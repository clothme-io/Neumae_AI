use super::*;
use crate::accounts::proposals as p;

row!(
    p::Summary,
    id,
    title,
    category,
    visibility,
    stage,
    revision,
    created_at
);
row!(p::QueueItem, id, category, visibility, stage, revision);
row!(
    p::Event,
    revision,
    action,
    stage,
    reason,
    checks,
    created_at
);
row!(p::Comment, id, revision, body, created_at, own);
struct Record {
    author_id: Uuid,
    category: String,
    stage: String,
    revision: i32,
    reviewer_id: Option<Uuid>,
}
row!(Record, author_id, category, stage, revision, reviewer_id);
const SUMMARY: &str = "SELECT p.id,r.document->>'title' AS title,p.category,p.visibility,p.stage,p.revision::text,p.created_at::text FROM improvement_proposals p JOIN improvement_proposal_revisions r ON r.proposal_id=p.id AND r.revision=p.revision";
impl Store {
    async fn proposal_actor(&self, raw: &str) -> Result<(Tx<'_>, Actor, bool), Fault> {
        if self.service != Service::Foundation {
            return Err(Fault::NotFound);
        }
        let (mut tx, a) = self.authenticated(raw).await?;
        setting(
            &mut tx,
            "neumae.proposal_strong",
            if a.strong { "true" } else { "false" },
        )
        .await?;
        let reviewer = sqlx::query_scalar("SELECT neumae_proposal_reviewer()")
            .fetch_one(&mut *tx)
            .await?;
        let admitted: bool = sqlx::query_scalar("SELECT neumae_proposal_admitted()")
            .fetch_one(&mut *tx)
            .await?;
        if !reviewer && !admitted {
            return Err(Fault::Forbidden);
        }
        Ok((tx, a, reviewer))
    }
    async fn record(tx: &mut Tx<'_>, id: Uuid) -> Result<Record, Fault> {
        // Serialize workflow, revision and discussion changes under one transaction lock.
        Self::lock_identity(tx, id).await?;
        Ok(sqlx::query_as("SELECT author_id,category,stage,revision,reviewer_id FROM improvement_proposals WHERE id=$1").bind(id).fetch_one(&mut **tx).await?)
    }
    async fn baseline(tx: &mut Tx<'_>, id: Option<Uuid>) -> Result<(), Fault> {
        if let Some(id) = id {
            let verified:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM model_public_releases r JOIN model_artifacts a ON a.version_id=r.id WHERE r.id=$1 AND a.state='verified')").bind(id).fetch_one(&mut **tx).await?;
            if !verified {
                return Err(Fault::Invalid);
            }
        }
        Ok(())
    }
    async fn proposal_event(
        tx: &mut Tx<'_>,
        id: Uuid,
        actor: Uuid,
        revision: i32,
        stage: &str,
        action: &p::Action,
    ) -> Result<(), Fault> {
        sqlx::query("INSERT INTO improvement_proposal_events(id,proposal_id,actor_id,revision,action,stage,reason,checks) VALUES($1,$2,$3,$4,$5,$6,$7,$8)")
            .bind(Uuid::new_v4()).bind(id).bind(actor).bind(revision).bind(&action.action).bind(stage).bind(&action.reason).bind(&action.checks).execute(&mut **tx).await?;
        audit(
            tx,
            actor,
            None,
            &format!("proposal.{}", action.action),
            Some(id),
        )
        .await?;
        Ok(())
    }
    pub async fn proposal_create(&self, raw: &str, input: p::Create) -> Result<p::Detail, Fault> {
        let doc = p::validate_document(&input.document)?;
        if !p::valid_category(&input.category)
            || !matches!(input.visibility.as_str(), "community" | "confidential")
        {
            return Err(Fault::Invalid);
        }
        let (mut tx, a, _) = self.proposal_actor(raw).await?;
        let author = a.identity.id;
        Self::scope(&mut tx, &a, input.tenant_id).await?;
        let own: bool = sqlx::query_scalar("SELECT neumae_proposal_owner($1,$2,$3)")
            .bind(author)
            .bind(input.tenant_id)
            .bind(input.workspace_id)
            .fetch_one(&mut *tx)
            .await?;
        if !own {
            return Err(Fault::Forbidden);
        }
        Self::baseline(&mut tx, input.baseline_version_id).await?;
        let id = Uuid::new_v4();
        sqlx::query("INSERT INTO improvement_proposals(id,author_id,tenant_id,workspace_id,category,visibility) VALUES($1,$2,$3,$4,$5,$6)")
            .bind(id).bind(author).bind(input.tenant_id).bind(input.workspace_id).bind(input.category).bind(input.visibility).execute(&mut *tx).await?;
        sqlx::query("INSERT INTO improvement_proposal_revisions(proposal_id,revision,document,baseline_version_id) VALUES($1,1,$2::jsonb,$3)").bind(id).bind(doc).bind(input.baseline_version_id).execute(&mut *tx).await?;
        Self::proposal_event(
            &mut tx,
            id,
            author,
            1,
            "draft",
            &p::Action {
                expected_revision: "1".into(),
                expected_stage: "draft".into(),
                action: "created".into(),
                reason: "Proposal draft created".into(),
                checks: vec![],
            },
        )
        .await?;
        tx.commit().await?;
        self.proposal_detail(raw, id).await
    }
    pub async fn proposal_list(&self, raw: &str) -> Result<Vec<p::Summary>, Fault> {
        let (mut tx, _, _) = self.proposal_actor(raw).await?;
        let result = sqlx::query_as(&format!(
            "{SUMMARY} ORDER BY p.created_at DESC,p.id LIMIT 100"
        ))
        .fetch_all(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(result)
    }
    pub async fn proposal_queue(&self, raw: &str) -> Result<Vec<p::QueueItem>, Fault> {
        let (mut tx, a, reviewer) = self.proposal_actor(raw).await?;
        if !reviewer {
            return Err(Fault::Forbidden);
        }
        let result=sqlx::query_as("SELECT id,category,visibility,stage,revision::text FROM improvement_proposals p WHERE stage NOT IN ('draft','withdrawn','rejected','technical-recommendation') AND author_id<>$1 AND (reviewer_id IS NULL OR reviewer_id=$1) AND NOT EXISTS(SELECT 1 FROM improvement_proposal_exclusions e WHERE e.proposal_id=p.id AND e.identity_id=$1) ORDER BY created_at,id LIMIT 100").bind(a.identity.id).fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(result)
    }
    pub async fn proposal_detail(&self, raw: &str, id: Uuid) -> Result<p::Detail, Fault> {
        let (mut tx, a, reviewer) = self.proposal_actor(raw).await?;
        Self::lock_identity(&mut tx, id).await?;
        let summary = sqlx::query_as(&format!("{SUMMARY} WHERE p.id=$1"))
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let (author, assigned): (Uuid, Option<Uuid>) =
            sqlx::query_as("SELECT author_id,reviewer_id FROM improvement_proposals WHERE id=$1")
                .bind(id)
                .fetch_one(&mut *tx)
                .await?;
        let is_author = author == a.identity.id;
        let is_reviewer = reviewer && assigned == Some(a.identity.id);
        let rows:Vec<(String,String,Option<Uuid>,String)>=sqlx::query_as("SELECT revision::text,document::text,baseline_version_id,created_at::text FROM improvement_proposal_revisions WHERE proposal_id=$1 ORDER BY revision").bind(id).fetch_all(&mut *tx).await?;
        let revisions = rows
            .into_iter()
            .map(|(revision, doc, baseline_version_id, created_at)| {
                Ok(p::Revision {
                    revision,
                    document: serde_json::from_str(&doc).map_err(|_| Fault::Unavailable)?,
                    baseline_version_id,
                    created_at,
                })
            })
            .collect::<Result<Vec<_>, Fault>>()?;
        let events=sqlx::query_as("SELECT revision::text,action,stage,reason,checks,created_at::text FROM improvement_proposal_events WHERE proposal_id=$1 ORDER BY created_at,id LIMIT 500").bind(id).fetch_all(&mut *tx).await?;
        let comments=sqlx::query_as("SELECT id,revision::text,body,created_at::text,actor_id=$2 AS own FROM improvement_proposal_comments WHERE proposal_id=$1 ORDER BY created_at,id LIMIT 200").bind(id).bind(a.identity.id).fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(p::Detail {
            summary,
            revisions,
            events,
            comments,
            is_author,
            is_reviewer,
        })
    }
    pub async fn proposal_revise(
        &self,
        raw: &str,
        id: Uuid,
        input: p::Revise,
    ) -> Result<(), Fault> {
        let doc = p::validate_document(&input.document)?;
        let (mut tx, a, _) = self.proposal_actor(raw).await?;
        let r = Self::record(&mut tx, id).await?;
        let own: bool = sqlx::query_scalar("SELECT neumae_proposal_private($1)")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        if r.author_id != a.identity.id
            || !own
            || !matches!(r.stage.as_str(), "draft" | "changes-requested" | "deferred")
        {
            return Err(Fault::Forbidden);
        }
        p::check_expected(
            r.revision,
            &r.stage,
            &input.expected_revision,
            &input.expected_stage,
        )?;
        if r.revision >= 50 {
            return Err(Fault::Conflict);
        }
        Self::baseline(&mut tx, input.baseline_version_id).await?;
        let next = r.revision + 1;
        let stage = if r.stage == "draft" {
            "draft"
        } else {
            "technical-triage"
        };
        sqlx::query("INSERT INTO improvement_proposal_revisions(proposal_id,revision,document,baseline_version_id) VALUES($1,$2,$3::jsonb,$4)").bind(id).bind(next).bind(doc).bind(input.baseline_version_id).execute(&mut *tx).await?;
        let n = sqlx::query(
            "UPDATE improvement_proposals SET revision=$2,stage=$3,reviewer_id=NULL WHERE id=$1",
        )
        .bind(id)
        .bind(next)
        .bind(stage)
        .execute(&mut *tx)
        .await?
        .rows_affected();
        if n != 1 {
            return Err(Fault::Forbidden);
        }
        Self::proposal_event(
            &mut tx,
            id,
            a.identity.id,
            next,
            stage,
            &p::Action {
                expected_revision: input.expected_revision,
                expected_stage: input.expected_stage,
                action: "revised".into(),
                reason: "New immutable revision".into(),
                checks: vec![],
            },
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn proposal_action(
        &self,
        raw: &str,
        id: Uuid,
        input: p::Action,
    ) -> Result<(), Fault> {
        let (mut tx, a, reviewer) = self.proposal_actor(raw).await?;
        let r = Self::record(&mut tx, id).await?;
        let actor = a.identity.id;
        p::check_expected(
            r.revision,
            &r.stage,
            &input.expected_revision,
            &input.expected_stage,
        )?;
        let private: bool = sqlx::query_scalar("SELECT neumae_proposal_private($1)")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let excluded:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM improvement_proposal_exclusions WHERE proposal_id=$1 AND identity_id=$2)").bind(id).bind(actor).fetch_one(&mut *tx).await?;
        let stage = p::transition(
            &p::Transition {
                stage: &r.stage,
                category: &r.category,
                author: r.author_id == actor && private,
                assigned: r.reviewer_id == Some(actor),
                reviewer_grant: reviewer,
                assigned_any: r.reviewer_id.is_some(),
                excluded,
            },
            &input,
        )?;
        if matches!(input.action.as_str(), "submit" | "recommend") {
            let baseline:Option<Uuid>=sqlx::query_scalar("SELECT baseline_version_id FROM improvement_proposal_revisions WHERE proposal_id=$1 AND revision=$2").bind(id).bind(r.revision).fetch_one(&mut *tx).await?;
            Self::baseline(&mut tx, baseline).await?;
        }
        if input.action == "recuse" {
            sqlx::query("INSERT INTO improvement_proposal_exclusions(proposal_id,identity_id) VALUES($1,$2)").bind(id).bind(actor).execute(&mut *tx).await?;
        }
        let assigned = match input.action.as_str() {
            "claim" => Some(actor),
            "recuse" => None,
            _ => r.reviewer_id,
        };
        let n = sqlx::query("UPDATE improvement_proposals SET stage=$2,reviewer_id=$3 WHERE id=$1")
            .bind(id)
            .bind(&stage)
            .bind(assigned)
            .execute(&mut *tx)
            .await?
            .rows_affected();
        if n != 1 {
            return Err(Fault::Forbidden);
        }
        Self::proposal_event(&mut tx, id, actor, r.revision, &stage, &input).await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn proposal_comment(
        &self,
        raw: &str,
        id: Uuid,
        input: p::CommentInput,
    ) -> Result<(), Fault> {
        if !crate::accounts::contributors::text(&input.body, 3, 1200) {
            return Err(Fault::Invalid);
        }
        let (mut tx, a, _) = self.proposal_actor(raw).await?;
        let r = Self::record(&mut tx, id).await?;
        let allowed: bool = sqlx::query_scalar("SELECT neumae_proposal_document($1)")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        if !allowed || r.stage != "community-discussion" {
            return Err(Fault::Forbidden);
        }
        if r.revision.to_string() != input.expected_revision {
            return Err(Fault::Conflict);
        }
        let count: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM improvement_proposal_comments WHERE proposal_id=$1",
        )
        .bind(id)
        .fetch_one(&mut *tx)
        .await?;
        if count >= 200 {
            return Err(Fault::Conflict);
        }
        sqlx::query("INSERT INTO improvement_proposal_comments(id,proposal_id,revision,actor_id,body) VALUES($1,$2,$3,$4,$5)").bind(Uuid::new_v4()).bind(id).bind(r.revision).bind(a.identity.id).bind(input.body).execute(&mut *tx).await?;
        audit(&mut tx, a.identity.id, None, "proposal.comment", Some(id)).await?;
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn actor(store: &Store, strong: bool) -> (String, Uuid, Context) {
        let subject = Uuid::new_v4().to_string();
        let session = store
            .login(
                "https://identity.example.test",
                &subject,
                &format!("{subject}@example.test"),
                "Proposal fixture",
                strong,
            )
            .await
            .unwrap();
        let identity = store.account(&session).await.unwrap().identity.id;
        let context = store
            .complete(
                &session,
                Onboarding {
                    path: "researcher".into(),
                    workspace_name: "Research fixture".into(),
                    focus: String::new(),
                    preference: String::new(),
                },
            )
            .await
            .unwrap();
        (session, identity, context)
    }
    fn document() -> p::Document {
        let v = "A documented concept for independent assessment".to_string();
        p::Document {
            title: "Fixture improvement".into(),
            problem: v.clone(),
            solution: v.clone(),
            rationale: v.clone(),
            benefits: v.clone(),
            alternatives: v.clone(),
            compatibility: v.clone(),
            safety: v.clone(),
            resources: v.clone(),
            methodology: v.clone(),
            rights: v.clone(),
            limitations: v,
        }
    }
    fn action(stage: &str, action: &str) -> p::Action {
        p::Action {
            expected_revision: "1".into(),
            expected_stage: stage.into(),
            action: action.into(),
            reason: "Documented independence and reasoning".into(),
            checks: vec![],
        }
    }
    #[tokio::test]
    #[ignore = "requires real disposable Foundation database with runtime and migration logins"]
    async fn real_database_proposals() {
        let pool = PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_URL").unwrap())
            .await
            .unwrap();
        let owner =
            PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL").unwrap())
                .await
                .unwrap();
        let store = Store::new(pool.clone(), Service::Foundation);
        let (author, author_id, scope) = actor(&store, true).await;
        let (community, community_id, foreign) = actor(&store, true).await;
        let (reviewer, reviewer_id, _) = actor(&store, true).await;
        let (reviewer2, reviewer2_id, _) = actor(&store, true).await;
        let (weak, weak_id, _) = actor(&store, false).await;
        let (outsider, _, _) = actor(&store, true).await;
        for id in [author_id, community_id] {
            sqlx::query("INSERT INTO contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline) VALUES($1,$2,'Fixture',ARRAY['researcher'],'researcher')").bind(Uuid::new_v4()).bind(id).execute(&owner).await.unwrap();
        }
        for id in [author_id, reviewer_id, reviewer2_id, weak_id] {
            sqlx::query("INSERT INTO proposal_review_grants(identity_id) VALUES($1)")
                .bind(id)
                .execute(&owner)
                .await
                .unwrap();
        }
        let create = |category: &str, visibility: &str| p::Create {
            tenant_id: scope.tenant_id,
            workspace_id: scope.workspace_id,
            category: category.into(),
            visibility: visibility.into(),
            document: document(),
            baseline_version_id: None,
        };
        assert!(matches!(
            store.proposal_list(&outsider).await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            store.proposal_queue(&weak).await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            Store::new(pool.clone(), Service::Cloud)
                .proposal_list(&author)
                .await,
            Err(Fault::NotFound)
        ));
        let mut wrong = create("standards", "confidential");
        wrong.workspace_id = foreign.workspace_id;
        assert!(matches!(
            store.proposal_create(&author, wrong).await,
            Err(Fault::Forbidden)
        ));
        let mut fake = create("standards", "confidential");
        fake.baseline_version_id = Some(Uuid::new_v4());
        assert!(matches!(
            store.proposal_create(&author, fake).await,
            Err(Fault::Invalid)
        ));
        let id = store
            .proposal_create(&author, create("standards", "confidential"))
            .await
            .unwrap()
            .summary
            .id;
        assert!(matches!(
            store.proposal_detail(&community, id).await,
            Err(Fault::NotFound)
        ));
        assert!(
            !store
                .proposal_queue(&reviewer)
                .await
                .unwrap()
                .iter()
                .any(|x| x.id == id)
        );
        store
            .proposal_action(&author, id, action("draft", "submit"))
            .await
            .unwrap();
        assert!(matches!(
            store
                .proposal_action(&author, id, action("technical-triage", "claim"))
                .await,
            Err(Fault::Forbidden)
        ));
        assert!(
            store
                .proposal_queue(&reviewer)
                .await
                .unwrap()
                .iter()
                .any(|x| x.id == id)
        );
        assert!(matches!(
            store.proposal_detail(&reviewer, id).await,
            Err(Fault::NotFound)
        ));
        store
            .proposal_action(&reviewer, id, action("technical-triage", "claim"))
            .await
            .unwrap();
        assert!(
            store
                .proposal_detail(&reviewer, id)
                .await
                .unwrap()
                .is_reviewer
        );
        assert!(matches!(
            store
                .proposal_action(&reviewer2, id, action("technical-triage", "claim"))
                .await,
            Err(Fault::Forbidden)
        ));
        store
            .proposal_action(&reviewer, id, action("technical-triage", "recuse"))
            .await
            .unwrap();
        assert!(matches!(
            store.proposal_detail(&reviewer, id).await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store
                .proposal_action(&reviewer, id, action("technical-triage", "claim"))
                .await,
            Err(Fault::Forbidden)
        ));
        store
            .proposal_action(&reviewer2, id, action("technical-triage", "claim"))
            .await
            .unwrap();
        store
            .proposal_action(&reviewer2, id, action("technical-triage", "discussion"))
            .await
            .unwrap();
        assert!(
            store
                .proposal_comment(
                    &community,
                    id,
                    p::CommentInput {
                        expected_revision: "1".into(),
                        body: "Unauthorized private comment".into()
                    }
                )
                .await
                .is_err()
        );
        store
            .proposal_comment(
                &author,
                id,
                p::CommentInput {
                    expected_revision: "1".into(),
                    body: "Confidential discussion".into(),
                },
            )
            .await
            .unwrap();
        for (s, a) in [
            ("community-discussion", "exploration"),
            ("accepted-for-exploration", "implement"),
            ("implementation-or-experimentation", "validate"),
        ] {
            store
                .proposal_action(&reviewer2, id, action(s, a))
                .await
                .unwrap();
        }
        assert!(matches!(
            store
                .proposal_action(
                    &reviewer2,
                    id,
                    action("independent-validation", "recommend")
                )
                .await,
            Err(Fault::Invalid)
        ));
        let mut recommendation = action("independent-validation", "recommend");
        recommendation.checks = p::CHECKS.iter().map(|s| s.to_string()).collect();
        store
            .proposal_action(&reviewer2, id, recommendation)
            .await
            .unwrap();
        assert_eq!(
            store
                .proposal_detail(&author, id)
                .await
                .unwrap()
                .summary
                .stage,
            "technical-recommendation"
        );
        let public = store
            .proposal_create(&author, create("research", "community"))
            .await
            .unwrap()
            .summary
            .id;
        store
            .proposal_revise(
                &author,
                public,
                p::Revise {
                    expected_revision: "1".into(),
                    expected_stage: "draft".into(),
                    document: document(),
                    baseline_version_id: None,
                },
            )
            .await
            .unwrap();
        assert!(matches!(
            store
                .proposal_action(&author, public, action("draft", "submit"))
                .await,
            Err(Fault::Conflict)
        ));
        let mut submit = action("draft", "submit");
        submit.expected_revision = "2".into();
        store
            .proposal_action(&author, public, submit)
            .await
            .unwrap();
        let result = store.proposal_detail(&community, public).await.unwrap();
        assert_eq!(result.revisions.len(), 1);
        assert!(result.events.is_empty());
        for (s, a) in [
            ("technical-triage", "claim"),
            ("technical-triage", "discussion"),
            ("community-discussion", "exploration"),
            ("accepted-for-exploration", "implement"),
            ("implementation-or-experimentation", "validate"),
        ] {
            let mut command = action(s, a);
            command.expected_revision = "2".into();
            store
                .proposal_action(&reviewer, public, command)
                .await
                .unwrap();
        }
        let mut command = action("independent-validation", "recommend");
        command.expected_revision = "2".into();
        command.checks = p::CHECKS.iter().map(|s| s.to_string()).collect();
        assert!(matches!(
            store.proposal_action(&reviewer, public, command).await,
            Err(Fault::Forbidden)
        ));
        // The assigned independent reviewer cannot bypass the empirical gate using SQL.
        let (mut tx, _, _) = store.proposal_actor(&reviewer).await.unwrap();
        let err = sqlx::query(
            "UPDATE improvement_proposals SET stage='technical-recommendation' WHERE id=$1",
        )
        .bind(public)
        .execute(&mut *tx)
        .await
        .unwrap_err();
        assert!(
            matches!(err, sqlx::Error::Database(ref e) if e.code().as_deref()==Some("42501"))
        );
        tx.rollback().await.unwrap();
        let (mut tx, _) = store.authenticated(&author).await.unwrap();
        assert!(
            sqlx::query(
                "UPDATE improvement_proposal_revisions SET document='{}' WHERE proposal_id=$1"
            )
            .bind(public)
            .execute(&mut *tx)
            .await
            .is_err()
        );
        tx.rollback().await.unwrap();
    }
}
