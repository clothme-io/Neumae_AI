// Foundation-only contributor persistence. All private operations use the verified account transaction.
use super::*;
use crate::accounts::contributors as c;

row!(
    c::Application,
    id,
    display_name,
    disciplines,
    primary_discipline,
    expertise,
    background,
    evidence,
    interests,
    availability,
    collaboration,
    status,
    appeal_used,
    submitted_at
);
row!(c::Event, action, message, created_at);
row!(
    c::Profile,
    id,
    display_name,
    disciplines,
    primary_discipline,
    biography,
    expertise,
    level,
    founding,
    maintainer,
    public_profile,
    research_authorized,
    working_groups
);
row!(
    c::PublicProfile,
    id,
    display_name,
    disciplines,
    primary_discipline,
    biography,
    expertise,
    level,
    founding,
    maintainer
);
const APP: &str = "id,display_name,disciplines,primary_discipline,expertise,background,evidence,interests,availability,collaboration,status,appeal_used,submitted_at::text AS submitted_at";
const PROFILE: &str = "id,display_name,disciplines,primary_discipline,biography,expertise,level,founding,maintainer,public_profile,research_authorized,working_groups";
type ReviewState = (
    Uuid,
    String,
    Option<Uuid>,
    Option<String>,
    Option<Uuid>,
    bool,
);

impl Store {
    async fn contributor_actor(&self, raw: &str) -> Result<(Tx<'_>, Actor), Fault> {
        if self.service != Service::Foundation {
            return Err(Fault::NotFound);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        setting(
            &mut tx,
            "neumae.contributor_strong",
            if actor.strong { "true" } else { "false" },
        )
        .await?;
        Ok((tx, actor))
    }
    async fn contributor_role(tx: &mut Tx<'_>, role: &str) -> Result<bool, Fault> {
        Ok(
            sqlx::query_scalar::<_, bool>("SELECT neumae_contributor_role($1)")
                .bind(role)
                .fetch_one(&mut **tx)
                .await?,
        )
    }
    async fn event(
        tx: &mut Tx<'_>,
        actor: Uuid,
        id: Uuid,
        action: &str,
        message: &str,
        visible: bool,
    ) -> Result<(), Fault> {
        sqlx::query("INSERT INTO contributor_events(id,application_id,actor_id,action,message,applicant_visible) VALUES($1,$2,$3,$4,$5,$6)")
            .bind(Uuid::new_v4()).bind(id).bind(actor).bind(action).bind(message).bind(visible).execute(&mut **tx).await?;
        Ok(())
    }
    async fn timeline(tx: &mut Tx<'_>, id: Uuid, applicant: bool) -> Result<Vec<c::Event>, Fault> {
        Ok(sqlx::query_as("SELECT action,message,created_at::text AS created_at FROM contributor_events WHERE application_id=$1 AND (NOT $2 OR applicant_visible) ORDER BY created_at,id")
            .bind(id).bind(applicant).fetch_all(&mut **tx).await?)
    }
    async fn application(tx: &mut Tx<'_>, id: Uuid) -> Result<c::Application, Fault> {
        Ok(sqlx::query_as(&format!(
            "SELECT {APP} FROM contributor_applications WHERE id=$1"
        ))
        .bind(id)
        .fetch_one(&mut **tx)
        .await?)
    }
    async fn sync_public(tx: &mut Tx<'_>, profile: Uuid) -> Result<(), Fault> {
        // Project only explicitly opted-in fields; none of the application or private
        // profile metadata (including email, identity ID or research authority) is published.
        let opted: bool =
            sqlx::query_scalar("SELECT public_profile FROM contributor_profiles WHERE id=$1")
                .bind(profile)
                .fetch_one(&mut **tx)
                .await?;
        if opted {
            sqlx::query("INSERT INTO contributor_public_profiles(id,display_name,disciplines,primary_discipline,biography,expertise,level,founding,maintainer) SELECT id,display_name,disciplines,primary_discipline,biography,expertise,level,founding,maintainer FROM contributor_profiles WHERE id=$1 ON CONFLICT(id) DO UPDATE SET display_name=excluded.display_name,disciplines=excluded.disciplines,primary_discipline=excluded.primary_discipline,biography=excluded.biography,expertise=excluded.expertise,level=excluded.level,founding=excluded.founding,maintainer=excluded.maintainer").bind(profile).execute(&mut **tx).await?;
        } else {
            sqlx::query("DELETE FROM contributor_public_profiles WHERE id=$1")
                .bind(profile)
                .execute(&mut **tx)
                .await?;
        }
        Ok(())
    }
    pub async fn contributor_state(&self, raw: &str) -> Result<c::State, Fault> {
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        let application: Option<c::Application> = sqlx::query_as(&format!(
            "SELECT {APP} FROM contributor_applications WHERE identity_id=$1"
        ))
        .bind(actor.identity.id)
        .fetch_optional(&mut *tx)
        .await?;
        let mut applications = Vec::new();
        if let Some(application) = application {
            let events = Self::timeline(&mut tx, application.id, true).await?;
            applications.push(c::ApplicantView {
                application,
                events,
            });
        }
        let profiles = sqlx::query_as(&format!(
            "SELECT {PROFILE} FROM contributor_profiles WHERE identity_id=$1"
        ))
        .bind(actor.identity.id)
        .fetch_all(&mut *tx)
        .await?;
        let review_roles = if actor.strong {
            sqlx::query_scalar(
                "SELECT role FROM contributor_programme_grants WHERE identity_id=$1 ORDER BY role",
            )
            .bind(actor.identity.id)
            .fetch_all(&mut *tx)
            .await?
        } else {
            Vec::new()
        };
        tx.commit().await?;
        Ok(c::State {
            applications,
            profiles,
            review_roles,
        })
    }
    pub async fn submit_contributor(
        &self,
        raw: &str,
        input: c::ApplicationInput,
    ) -> Result<c::ApplicantView, Fault> {
        c::validate(&input)?;
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        Self::lock_identity(&mut tx, actor.identity.id).await?;
        let existing: Option<Uuid> =
            sqlx::query_scalar("SELECT id FROM contributor_applications WHERE identity_id=$1")
                .bind(actor.identity.id)
                .fetch_optional(&mut *tx)
                .await?;
        if let Some(id) = existing {
            if id != input.id {
                return Err(Fault::Conflict);
            }
            // Reuse the original record on a network retry; never overwrite application evidence.
        } else {
            sqlx::query("INSERT INTO contributor_applications(id,identity_id,display_name,disciplines,primary_discipline,expertise,background,evidence,interests,availability,collaboration,public_profile) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)")
                .bind(input.id).bind(actor.identity.id).bind(&actor.identity.display_name).bind(&input.disciplines).bind(&input.primary).bind(&input.expertise).bind(&input.background).bind(&input.evidence).bind(&input.interests).bind(&input.availability).bind(&input.collaboration).bind(input.public_profile).execute(&mut *tx).await?;
            Self::event(
                &mut tx,
                actor.identity.id,
                input.id,
                "submitted",
                "Application received.",
                true,
            )
            .await?;
        }
        let application = Self::application(&mut tx, input.id).await?;
        let events = Self::timeline(&mut tx, input.id, true).await?;
        tx.commit().await?;
        Ok(c::ApplicantView {
            application,
            events,
        })
    }
    pub async fn contributor_applicant_action(
        &self,
        raw: &str,
        id: Uuid,
        input: c::Action,
    ) -> Result<(), Fault> {
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        let (status, used, reviewer, decider): (String,bool,Option<Uuid>,Option<Uuid>) = sqlx::query_as("SELECT status,appeal_used,reviewer_id,decision_by FROM contributor_applications WHERE id=$1 AND identity_id=$2 FOR UPDATE")
            .bind(id).bind(actor.identity.id).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        let next = match input.action.as_str() {
            "respond" if status == "information-requested" && c::text(&input.message, 3, 600) => {
                "under-review"
            }
            "withdraw"
                if matches!(
                    status.as_str(),
                    "submitted"
                        | "under-review"
                        | "information-requested"
                        | "recommended"
                        | "appeal-requested"
                ) =>
            {
                "withdrawn"
            }
            "appeal" if status == "rejected" && !used && c::text(&input.message, 3, 600) => {
                "appeal-requested"
            }
            "respond" | "withdraw" | "appeal" => return Err(Fault::Conflict),
            _ => return Err(Fault::Invalid),
        };
        if !c::text(&input.message, 0, 600) {
            return Err(Fault::Invalid);
        }
        if next == "appeal-requested" {
            if let Some(reviewer) = reviewer {
                sqlx::query("INSERT INTO contributor_exclusions(application_id,identity_id) VALUES($1,$2) ON CONFLICT DO NOTHING").bind(id).bind(reviewer).execute(&mut *tx).await?;
            }
            sqlx::query("UPDATE contributor_applications SET status=$1,appeal_used=true,prior_decider=$2,reviewer_id=NULL,recommendation=NULL,decision_by=NULL WHERE id=$3").bind(next).bind(decider).bind(id).execute(&mut *tx).await?;
        } else {
            sqlx::query("UPDATE contributor_applications SET status=$1 WHERE id=$2")
                .bind(next)
                .bind(id)
                .execute(&mut *tx)
                .await?;
        }
        Self::event(
            &mut tx,
            actor.identity.id,
            id,
            &input.action,
            &input.message,
            true,
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn contributor_review(&self, raw: &str) -> Result<Vec<c::ReviewView>, Fault> {
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        let reviewer = Self::contributor_role(&mut tx, "reviewer").await?;
        let decider = Self::contributor_role(&mut tx, "decider").await?;
        if !reviewer && !decider {
            return Err(Fault::Forbidden);
        }
        let rows: Vec<(Uuid,Option<Uuid>,Option<String>)> = sqlx::query_as("SELECT id,reviewer_id,recommendation FROM contributor_applications a WHERE identity_id<>$1 AND (($2 AND (reviewer_id=$1 OR status IN ('submitted','appeal-requested'))) OR ($3 AND status='recommended')) AND NOT EXISTS (SELECT 1 FROM contributor_exclusions e WHERE e.application_id=a.id AND e.identity_id=$1) AND prior_decider IS DISTINCT FROM $1 ORDER BY submitted_at,id LIMIT 100")
            .bind(actor.identity.id).bind(reviewer).bind(decider).fetch_all(&mut *tx).await?;
        let mut result = Vec::new();
        for (id, reviewer_id, recommendation) in rows {
            result.push(c::ReviewView {
                application: Self::application(&mut tx, id).await?,
                reviewer_id,
                recommendation,
                events: Self::timeline(&mut tx, id, false).await?,
            });
        }
        tx.commit().await?;
        Ok(result)
    }
    pub async fn contributor_review_action(
        &self,
        raw: &str,
        id: Uuid,
        input: c::Action,
    ) -> Result<(), Fault> {
        if !c::text(&input.message, 0, 600) {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        let reviewer_role = Self::contributor_role(&mut tx, "reviewer").await?;
        let decider_role = Self::contributor_role(&mut tx, "decider").await?;
        if !reviewer_role && !decider_role {
            return Err(Fault::Forbidden);
        }
        let (applicant,status,reviewer,recommendation,prior_decider,appeal): ReviewState = sqlx::query_as("SELECT identity_id,status,reviewer_id,recommendation,prior_decider,appeal_used FROM contributor_applications WHERE id=$1 FOR UPDATE")
            .bind(id).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        let actor_id = actor.identity.id;
        let excluded: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM contributor_exclusions WHERE application_id=$1 AND identity_id=$2)").bind(id).bind(actor_id).fetch_one(&mut *tx).await?;
        if applicant == actor_id || prior_decider == Some(actor_id) || excluded {
            return Err(Fault::Forbidden);
        }
        let assigned = reviewer_role && reviewer == Some(actor_id);
        let require_reason = !matches!(input.action.as_str(), "claim" | "recuse");
        if require_reason && !c::text(&input.message, 3, 600) {
            return Err(Fault::Invalid);
        }
        let mut visible = true;
        match input.action.as_str() {
            "claim"
                if reviewer_role
                    && reviewer.is_none()
                    && matches!(status.as_str(), "submitted" | "appeal-requested") =>
            {
                sqlx::query("UPDATE contributor_applications SET status='under-review',reviewer_id=$1 WHERE id=$2").bind(actor_id).bind(id).execute(&mut *tx).await?;
            }
            "recuse"
                if assigned
                    && matches!(
                        status.as_str(),
                        "under-review" | "information-requested" | "recommended"
                    ) =>
            {
                sqlx::query("INSERT INTO contributor_exclusions(application_id,identity_id) VALUES($1,$2) ON CONFLICT DO NOTHING").bind(id).bind(actor_id).execute(&mut *tx).await?;
                sqlx::query("UPDATE contributor_applications SET status=$1,reviewer_id=NULL,recommendation=NULL WHERE id=$2").bind(if appeal {"appeal-requested"} else {"submitted"}).bind(id).execute(&mut *tx).await?;
                visible = false;
            }
            "request-information" if assigned && status == "under-review" => {
                sqlx::query("UPDATE contributor_applications SET status='information-requested' WHERE id=$1").bind(id).execute(&mut *tx).await?;
            }
            "note" if assigned && status == "under-review" => {
                visible = false;
            }
            "recommend-accept" | "recommend-reject" if assigned && status == "under-review" => {
                let outcome = if input.action == "recommend-accept" {
                    "accepted"
                } else {
                    "rejected"
                };
                sqlx::query("UPDATE contributor_applications SET status='recommended',recommendation=$1 WHERE id=$2").bind(outcome).bind(id).execute(&mut *tx).await?;
                visible = false;
            }
            "accept" | "reject"
                if decider_role
                    && status == "recommended"
                    && reviewer.is_some()
                    && reviewer != Some(actor_id)
                    && recommendation.is_some() =>
            {
                let outcome = if input.action == "accept" {
                    "accepted"
                } else {
                    "rejected"
                };
                sqlx::query(
                    "UPDATE contributor_applications SET status=$1,decision_by=$2 WHERE id=$3",
                )
                .bind(outcome)
                .bind(actor_id)
                .bind(id)
                .execute(&mut *tx)
                .await?;
                if outcome == "accepted" {
                    let profile = Uuid::new_v4();
                    sqlx::query("INSERT INTO contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline,public_profile) SELECT $1,identity_id,display_name,disciplines,primary_discipline,public_profile FROM contributor_applications WHERE id=$2").bind(profile).bind(id).execute(&mut *tx).await?;
                    Self::sync_public(&mut tx, profile).await?;
                }
            }
            "claim"
            | "recuse"
            | "request-information"
            | "note"
            | "recommend-accept"
            | "recommend-reject"
            | "accept"
            | "reject" => return Err(Fault::Forbidden),
            _ => return Err(Fault::Invalid),
        }
        Self::event(
            &mut tx,
            actor_id,
            id,
            &input.action,
            &input.message,
            visible,
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn update_contributor_profile(
        &self,
        raw: &str,
        input: c::ProfileInput,
    ) -> Result<(), Fault> {
        if !c::validate_profile(&input) {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        let profile: Uuid = sqlx::query_scalar(
            "SELECT id FROM contributor_profiles WHERE identity_id=$1 FOR UPDATE",
        )
        .bind(actor.identity.id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(Fault::NotFound)?;
        sqlx::query("UPDATE contributor_profiles SET display_name=$1,biography=$2,expertise=$3,public_profile=$4,working_groups=$5 WHERE id=$6").bind(&actor.identity.display_name).bind(&input.biography).bind(&input.expertise).bind(input.public_profile).bind(&input.working_groups).bind(profile).execute(&mut *tx).await?;
        Self::sync_public(&mut tx, profile).await?;
        audit(
            &mut tx,
            actor.identity.id,
            None,
            "contributor.profile_updated",
            Some(profile),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn contributor_directory(&self) -> Result<Vec<c::PublicProfile>, Fault> {
        if self.service != Service::Foundation {
            return Err(Fault::NotFound);
        }
        let mut tx = self.begin().await?;
        let rows=sqlx::query_as("SELECT id,display_name,disciplines,primary_discipline,biography,expertise,level,founding,maintainer FROM contributor_public_profiles ORDER BY display_name,id LIMIT 100").fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(rows)
    }
    pub async fn contributor_members(&self, raw: &str) -> Result<Vec<c::Profile>, Fault> {
        let (mut tx, _) = self.contributor_actor(raw).await?;
        if !Self::contributor_role(&mut tx, "programme-admin").await? {
            return Err(Fault::Forbidden);
        }
        let rows = sqlx::query_as(&format!(
            "SELECT {PROFILE} FROM contributor_profiles ORDER BY display_name,id LIMIT 100"
        ))
        .fetch_all(&mut *tx)
        .await?;
        tx.commit().await?;
        Ok(rows)
    }
    pub async fn contributor_designation(
        &self,
        raw: &str,
        id: Uuid,
        input: c::Designation,
    ) -> Result<(), Fault> {
        if !c::valid_designation(&input) {
            return Err(Fault::Invalid);
        }
        let (mut tx, actor) = self.contributor_actor(raw).await?;
        if !Self::contributor_role(&mut tx, "programme-admin").await? {
            return Err(Fault::Forbidden);
        }
        let n=sqlx::query("UPDATE contributor_profiles SET level=$1,maintainer=$2,research_authorized=$3 WHERE id=$4 AND identity_id<>$5")
            .bind(&input.level).bind(input.maintainer).bind(input.research_authorized).bind(id).bind(actor.identity.id).execute(&mut *tx).await?.rows_affected();
        if n != 1 {
            return Err(Fault::NotFound);
        }
        sqlx::query("INSERT INTO contributor_designation_audit(id,profile_id,actor_id,level,maintainer,research_authorized,reason) VALUES($1,$2,$3,$4,$5,$6,$7)")
            .bind(Uuid::new_v4()).bind(id).bind(actor.identity.id).bind(&input.level).bind(input.maintainer).bind(input.research_authorized).bind(&input.message).execute(&mut *tx).await?;
        Self::sync_public(&mut tx, id).await?;
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    async fn login(store: &Store, strong: bool) -> (String, Uuid) {
        let id = Uuid::new_v4().to_string();
        let raw = store
            .login(
                "https://identity.example.test",
                &id,
                &format!("{id}@example.test"),
                "Programme fixture",
                strong,
            )
            .await
            .unwrap();
        let actor = store.account(&raw).await.unwrap().identity.id;
        (raw, actor)
    }
    fn action(name: &str) -> c::Action {
        c::Action {
            action: name.into(),
            message: "Test evidence and reason".into(),
        }
    }
    #[tokio::test]
    #[ignore = "requires disposable migrated Foundation database and migration owner"]
    async fn real_database_contributor_programme() {
        let pool = PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_URL").unwrap())
            .await
            .unwrap();
        let owner =
            PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL").unwrap())
                .await
                .unwrap();
        let store = Store::new(pool.clone(), Service::Foundation);
        let (applicant, applicant_id) = login(&store, true).await;
        let (outsider, _) = login(&store, true).await;
        let (weak, weak_id) = login(&store, false).await;
        let (reviewer, reviewer_id) = login(&store, true).await;
        let (decider, decider_id) = login(&store, true).await;
        let (reviewer2, reviewer2_id) = login(&store, true).await;
        let (decider2, decider2_id) = login(&store, true).await;
        let (admin, admin_id) = login(&store, true).await;
        for (identity, role) in [
            (applicant_id, "reviewer"),
            (weak_id, "reviewer"),
            (reviewer_id, "reviewer"),
            (reviewer_id, "decider"),
            (decider_id, "decider"),
            (reviewer2_id, "reviewer"),
            (decider2_id, "decider"),
            (admin_id, "programme-admin"),
        ] {
            sqlx::query("INSERT INTO contributor_programme_grants(identity_id,role) VALUES($1,$2)")
                .bind(identity)
                .bind(role)
                .execute(&owner)
                .await
                .unwrap();
        }
        let id = Uuid::new_v4();
        let input = c::ApplicationInput {
            id,
            disciplines: vec!["data-contributor".into()],
            primary: "data-contributor".into(),
            expertise: "Linguistics".into(),
            background: "Teaching".into(),
            evidence: "Private evidence".into(),
            interests: "Corpus quality".into(),
            availability: "Occasional".into(),
            collaboration: "Independent".into(),
            acknowledged: true,
            public_profile: true,
        };
        assert_eq!(
            store
                .submit_contributor(&applicant, input.clone())
                .await
                .unwrap()
                .application
                .status,
            "submitted"
        );
        assert_eq!(
            store
                .submit_contributor(&applicant, input)
                .await
                .unwrap()
                .events
                .len(),
            1
        );
        assert!(
            store
                .contributor_state(&outsider)
                .await
                .unwrap()
                .applications
                .is_empty()
        );
        assert!(matches!(
            store
                .contributor_applicant_action(&outsider, id, action("withdraw"))
                .await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store.contributor_review(&weak).await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            store
                .contributor_review_action(&applicant, id, action("claim"))
                .await,
            Err(Fault::Forbidden)
        ));
        store
            .contributor_review_action(&reviewer, id, action("claim"))
            .await
            .unwrap();
        store
            .contributor_review_action(&reviewer, id, action("note"))
            .await
            .unwrap();
        store
            .contributor_review_action(&reviewer, id, action("request-information"))
            .await
            .unwrap();
        store
            .contributor_applicant_action(&applicant, id, action("respond"))
            .await
            .unwrap();
        store
            .contributor_review_action(&reviewer, id, action("recommend-reject"))
            .await
            .unwrap();
        let state = store.contributor_state(&applicant).await.unwrap();
        assert!(
            !state.applications[0]
                .events
                .iter()
                .any(|e| e.action == "note" || e.action == "recommend-reject")
        );
        assert!(matches!(
            store
                .contributor_review_action(&reviewer, id, action("accept"))
                .await,
            Err(Fault::Forbidden)
        ));
        store
            .contributor_review_action(&decider, id, action("reject"))
            .await
            .unwrap();
        store
            .contributor_applicant_action(&applicant, id, action("appeal"))
            .await
            .unwrap();
        assert!(matches!(
            store
                .contributor_review_action(&reviewer, id, action("claim"))
                .await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            store
                .contributor_review_action(&decider, id, action("accept"))
                .await,
            Err(Fault::Forbidden)
        ));
        store
            .contributor_review_action(&reviewer2, id, action("claim"))
            .await
            .unwrap();
        store
            .contributor_review_action(&reviewer2, id, action("recommend-accept"))
            .await
            .unwrap();
        store
            .contributor_review_action(&decider2, id, action("accept"))
            .await
            .unwrap();
        let state = store.contributor_state(&applicant).await.unwrap();
        assert_eq!(state.applications[0].application.status, "accepted");
        let profile = &state.profiles[0];
        assert_eq!(profile.level, "1");
        assert!(profile.founding && !profile.maintainer && !profile.research_authorized);
        let public = store.contributor_directory().await.unwrap();
        assert!(public.iter().any(|p| p.id == profile.id));
        assert!(
            !serde_json::to_string(&public)
                .unwrap()
                .contains("Private evidence")
        );
        assert!(matches!(
            store
                .contributor_designation(
                    &outsider,
                    profile.id,
                    c::Designation {
                        level: "5".into(),
                        maintainer: true,
                        research_authorized: true,
                        message: "Reason".into()
                    }
                )
                .await,
            Err(Fault::Forbidden)
        ));
        store
            .contributor_designation(
                &admin,
                profile.id,
                c::Designation {
                    level: "2".into(),
                    maintainer: false,
                    research_authorized: false,
                    message: "Verified contribution".into(),
                },
            )
            .await
            .unwrap();
        store
            .update_contributor_profile(
                &applicant,
                c::ProfileInput {
                    biography: "Public bio".into(),
                    expertise: "Data".into(),
                    public_profile: false,
                    working_groups: vec!["data-knowledge".into()],
                },
            )
            .await
            .unwrap();
        let updated = store.contributor_state(&applicant).await.unwrap();
        assert_eq!(updated.profiles[0].level, "2");
        assert_eq!(updated.profiles[0].working_groups, vec!["data-knowledge"]);
        assert!(
            !store
                .contributor_directory()
                .await
                .unwrap()
                .iter()
                .any(|p| p.id == profile.id)
        );
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM contributor_applications")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count, 0);
        assert!(sqlx::query("INSERT INTO contributor_programme_grants(identity_id,role) VALUES($1,'programme-admin')").bind(applicant_id).execute(&pool).await.is_err());
    }
}
