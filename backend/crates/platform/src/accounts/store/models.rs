use super::*;
use crate::accounts::models as m;
row!(m::Project, id, owner_id, name, summary);
row!(
    m::Version,
    id,
    model_id,
    version,
    card,
    license,
    intended_use,
    limitations,
    evaluation,
    artifact_name,
    artifact_format,
    artifact_sha256,
    artifact_bytes,
    status,
    reviewer_id,
    approver_id
);
row!(m::Event, version_id, action, reason, created_at);
row!(
    m::PublicRelease,
    id,
    model_id,
    name,
    summary,
    version,
    card,
    license,
    intended_use,
    limitations,
    evaluation,
    artifact_name,
    artifact_format,
    artifact_sha256,
    artifact_bytes,
    published_at
);
impl Store {
    async fn model_actor(&self, raw: &str) -> Result<(Tx<'_>, Actor, Vec<String>), Fault> {
        if self.service != Service::Foundation {
            return Err(Fault::NotFound);
        }
        let (mut tx, a) = self.authenticated(raw).await?;
        setting(
            &mut tx,
            "neumae.model_strong",
            if a.strong { "true" } else { "false" },
        )
        .await?;
        let roles = if a.strong {
            sqlx::query_scalar(
                "SELECT role FROM model_registry_grants WHERE identity_id=$1 ORDER BY role",
            )
            .bind(a.identity.id)
            .fetch_all(&mut *tx)
            .await?
        } else {
            vec![]
        };
        Ok((tx, a, roles))
    }
    pub async fn model_state(&self, raw: &str) -> Result<m::State, Fault> {
        let (mut tx, _, roles) = self.model_actor(raw).await?;
        // No privileged data if role list is empty; RLS independently limits rows.
        let projects=sqlx::query_as("SELECT id,owner_id,name,summary FROM model_projects ORDER BY created_at DESC LIMIT 100").fetch_all(&mut *tx).await?;
        let versions=sqlx::query_as("SELECT id,model_id,version,card,license,intended_use,limitations,evaluation,artifact_name,artifact_format,artifact_sha256,artifact_bytes,status,reviewer_id,approver_id FROM model_versions ORDER BY created_at DESC LIMIT 100").fetch_all(&mut *tx).await?;
        let events=sqlx::query_as("SELECT version_id,action,reason,created_at::text FROM model_release_events ORDER BY created_at DESC LIMIT 500").fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(m::State {
            roles,
            projects,
            versions,
            events,
        })
    }
    pub async fn model_create(&self, raw: &str, p: m::ProjectInput) -> Result<(), Fault> {
        if !m::valid_project(&p) {
            return Err(Fault::Invalid);
        }
        let (mut tx, a, roles) = self.model_actor(raw).await?;
        if !roles.iter().any(|r| r == "model-author") {
            return Err(Fault::Forbidden);
        }
        sqlx::query("INSERT INTO model_projects(id,owner_id,name,summary) VALUES($1,$2,$3,$4)")
            .bind(p.id)
            .bind(a.identity.id)
            .bind(&p.name)
            .bind(&p.summary)
            .execute(&mut *tx)
            .await?;
        audit(&mut tx, a.identity.id, None, "model.created", Some(p.id)).await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn model_version(
        &self,
        raw: &str,
        model: Uuid,
        v: m::VersionInput,
    ) -> Result<(), Fault> {
        if !m::valid_version(&v) {
            return Err(Fault::Invalid);
        }
        let (mut tx, a, roles) = self.model_actor(raw).await?;
        if !roles.iter().any(|r| r == "model-author") {
            return Err(Fault::Forbidden);
        }
        let owned: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM model_projects WHERE id=$1 AND owner_id=$2)",
        )
        .bind(model)
        .bind(a.identity.id)
        .fetch_one(&mut *tx)
        .await?;
        if !owned {
            return Err(Fault::NotFound);
        }
        sqlx::query("INSERT INTO model_versions(id,model_id,version,card,license,intended_use,limitations,evaluation,artifact_name,artifact_format,artifact_sha256,artifact_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)").bind(v.id).bind(model).bind(&v.version).bind(&v.card).bind(&v.license).bind(&v.intended_use).bind(&v.limitations).bind(&v.evaluation).bind(&v.artifact_name).bind(&v.artifact_format).bind(&v.artifact_sha256).bind(&v.artifact_bytes).execute(&mut *tx).await?;
        audit(
            &mut tx,
            a.identity.id,
            None,
            "model.version_created",
            Some(v.id),
        )
        .await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn model_action(&self, raw: &str, id: Uuid, input: m::Action) -> Result<(), Fault> {
        let (mut tx, a, roles) = self.model_actor(raw).await?;
        if roles.is_empty() {
            return Err(Fault::Forbidden);
        }
        let (status,owner,reviewer,approver):(String,Uuid,Option<Uuid>,Option<Uuid>)=sqlx::query_as("SELECT v.status,p.owner_id,v.reviewer_id,v.approver_id FROM model_versions v JOIN model_projects p ON p.id=v.model_id WHERE v.id=$1 FOR UPDATE OF v").bind(id).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        let has = |role: &str| roles.iter().any(|r| r == role);
        let next = m::transition(
            &m::Transition {
                status: &status,
                owner,
                reviewer,
                approver,
                actor: a.identity.id,
                author_grant: has("model-author"),
                review_grant: has("model-reviewer"),
                release_grant: has("model-releaser"),
            },
            &input,
        )?;
        let reviewer = if next == "recommended" {
            Some(a.identity.id)
        } else {
            reviewer
        };
        let approver = if next == "approved" {
            Some(a.identity.id)
        } else {
            approver
        };
        sqlx::query("UPDATE model_versions SET status=$1,reviewer_id=$2,approver_id=$3,published_at=CASE WHEN $1='published' THEN now() ELSE published_at END WHERE id=$4").bind(next).bind(reviewer).bind(approver).bind(id).execute(&mut *tx).await?;
        if next == "published" {
            sqlx::query("INSERT INTO model_public_releases(id,model_id,name,summary,version,card,license,intended_use,limitations,evaluation,artifact_name,artifact_format,artifact_sha256,artifact_bytes,published_at) SELECT v.id,v.model_id,p.name,p.summary,v.version,v.card,v.license,v.intended_use,v.limitations,v.evaluation,v.artifact_name,v.artifact_format,v.artifact_sha256,v.artifact_bytes,v.published_at FROM model_versions v JOIN model_projects p ON p.id=v.model_id WHERE v.id=$1").bind(id).execute(&mut *tx).await?;
        } else if next == "withdrawn" {
            sqlx::query("DELETE FROM model_public_releases WHERE id=$1")
                .bind(id)
                .execute(&mut *tx)
                .await?;
        }
        sqlx::query("INSERT INTO model_release_events(id,version_id,actor_id,action,reason) VALUES($1,$2,$3,$4,$5)").bind(Uuid::new_v4()).bind(id).bind(a.identity.id).bind(&input.action).bind(&input.reason).execute(&mut *tx).await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn model_registry(&self) -> Result<Vec<m::PublicRelease>, Fault> {
        if self.service != Service::Foundation {
            return Err(Fault::NotFound);
        }
        let mut tx = self.begin().await?;
        let items=sqlx::query_as("SELECT id,model_id,name,summary,version,card,license,intended_use,limitations,evaluation,artifact_name,artifact_format,artifact_sha256,artifact_bytes,published_at::text FROM model_public_releases ORDER BY published_at DESC LIMIT 100").fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(items)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    async fn actor(store: &Store, strong: bool) -> (String, Uuid) {
        let subject = Uuid::new_v4().to_string();
        let session = store
            .login(
                "https://identity.example.test",
                &subject,
                &format!("{subject}@example.test"),
                "Release fixture",
                strong,
            )
            .await
            .unwrap();
        let id = store.account(&session).await.unwrap().identity.id;
        (session, id)
    }
    fn action(s: &str) -> m::Action {
        m::Action {
            action: s.into(),
            reason: "Documented test evidence".into(),
        }
    }
    fn version() -> m::VersionInput {
        m::VersionInput {
            id: Uuid::new_v4(),
            version: "0.1.0".into(),
            card: "Test model card".into(),
            license: "Apache-2.0".into(),
            intended_use: "Research test".into(),
            limitations: "Not released for production use".into(),
            evaluation: "Documented evaluation fixture".into(),
            artifact_name: "weights.safetensors".into(),
            artifact_format: "safetensors".into(),
            artifact_sha256: "a".repeat(64),
            artifact_bytes: "1000".into(),
        }
    }
    #[test]
    fn manifest_validation_and_role_separation() {
        let mut v = version();
        assert!(m::valid_version(&v));
        v.artifact_name = "../weights".into();
        assert!(!m::valid_version(&v));
        v = version();
        v.artifact_bytes = "0".into();
        assert!(!m::valid_version(&v));
        let id = Uuid::new_v4();
        let state = m::Transition {
            status: "submitted",
            owner: id,
            actor: id,
            reviewer: None,
            approver: None,
            author_grant: true,
            review_grant: true,
            release_grant: true,
        };
        assert!(m::transition(&state, &action("recommend")).is_err());
    }
    #[tokio::test]
    #[ignore = "requires disposable Foundation PostgreSQL and migration owner"]
    async fn real_database_model_release_registry() {
        let pool = PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_URL").unwrap())
            .await
            .unwrap();
        let owner =
            PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL").unwrap())
                .await
                .unwrap();
        let store = Store::new(pool.clone(), Service::Foundation);
        let (author, author_id) = actor(&store, true).await;
        let (reviewer, reviewer_id) = actor(&store, true).await;
        let (releaser, releaser_id) = actor(&store, true).await;
        let (weak, weak_id) = actor(&store, false).await;
        let (outsider, _) = actor(&store, true).await;
        for (id, role) in [
            (author_id, "model-author"),
            (author_id, "model-reviewer"),
            (author_id, "model-releaser"),
            (reviewer_id, "model-reviewer"),
            (reviewer_id, "model-releaser"),
            (releaser_id, "model-releaser"),
            (weak_id, "model-author"),
        ] {
            sqlx::query("INSERT INTO model_registry_grants(identity_id,role) VALUES($1,$2)")
                .bind(id)
                .bind(role)
                .execute(&owner)
                .await
                .unwrap();
        }
        let model = Uuid::new_v4();
        let project = m::ProjectInput {
            id: model,
            name: format!("Fixture {model}"),
            summary: "Test model only".into(),
        };
        assert!(matches!(
            store.model_create(&weak, project.clone()).await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            store.model_create(&outsider, project.clone()).await,
            Err(Fault::Forbidden)
        ));
        store.model_create(&author, project).await.unwrap();
        let v = version();
        let id = v.id;
        store
            .model_version(&author, model, v.clone())
            .await
            .unwrap();
        assert!(matches!(
            store.model_version(&author, model, v).await,
            Err(Fault::Conflict)
        ));
        assert!(
            sqlx::query("UPDATE model_versions SET card='tampered' WHERE id=$1")
                .bind(id)
                .execute(&pool)
                .await
                .is_err()
        );
        assert!(
            store
                .model_state(&reviewer)
                .await
                .unwrap()
                .versions
                .iter()
                .all(|v| v.id != id)
        );
        assert!(
            store
                .model_state(&outsider)
                .await
                .unwrap()
                .projects
                .is_empty()
        );
        assert!(
            store
                .model_registry()
                .await
                .unwrap()
                .iter()
                .all(|v| v.id != id)
        );
        assert!(
            store
                .model_action(&releaser, id, action("publish"))
                .await
                .is_err()
        );
        store
            .model_action(&author, id, action("submit"))
            .await
            .unwrap();
        assert!(matches!(
            store.model_action(&author, id, action("recommend")).await,
            Err(Fault::Forbidden)
        ));
        store
            .model_action(&reviewer, id, action("recommend"))
            .await
            .unwrap();
        assert!(matches!(
            store.model_action(&reviewer, id, action("approve")).await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            store.model_action(&author, id, action("approve")).await,
            Err(Fault::Forbidden)
        ));
        store
            .model_action(&releaser, id, action("approve"))
            .await
            .unwrap();
        assert!(
            store
                .model_registry()
                .await
                .unwrap()
                .iter()
                .all(|v| v.id != id)
        );
        store
            .model_action(&releaser, id, action("publish"))
            .await
            .unwrap();
        let releases = store.model_registry().await.unwrap();
        let release = releases.iter().find(|v| v.id == id).unwrap();
        assert_eq!(release.artifact_sha256, "a".repeat(64));
        let public = serde_json::to_string(release).unwrap();
        assert!(
            !public.contains(&author_id.to_string())
                && !public.contains("reviewer_id")
                && !public.contains("Documented test evidence")
        );
        assert!(
            store
                .model_action(&author, id, action("withdraw"))
                .await
                .is_err()
        );
        store
            .model_action(&releaser, id, action("withdraw"))
            .await
            .unwrap();
        assert!(
            store
                .model_registry()
                .await
                .unwrap()
                .iter()
                .all(|v| v.id != id)
        );
        assert!(
            store
                .model_action(&releaser, id, action("publish"))
                .await
                .is_err()
        );
        assert_eq!(
            store
                .model_state(&author)
                .await
                .unwrap()
                .events
                .iter()
                .filter(|e| e.version_id == id)
                .count(),
            5
        );
        let mut rejected = version();
        rejected.version = "0.2.0".into();
        let rejected_id = rejected.id;
        store.model_version(&author, model, rejected).await.unwrap();
        store
            .model_action(&author, rejected_id, action("submit"))
            .await
            .unwrap();
        store
            .model_action(&reviewer, rejected_id, action("reject"))
            .await
            .unwrap();
        assert!(
            store
                .model_action(&releaser, rejected_id, action("publish"))
                .await
                .is_err()
        );
        assert!(
            store
                .model_registry()
                .await
                .unwrap()
                .iter()
                .all(|v| v.id != rejected_id)
        );
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM model_versions")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count, 0);
        assert!(
            sqlx::query(
                "INSERT INTO model_registry_grants(identity_id,role) VALUES($1,'model-releaser')"
            )
            .bind(author_id)
            .execute(&pool)
            .await
            .is_err()
        );
        assert!(matches!(
            Store::new(pool, Service::Cloud).model_registry().await,
            Err(Fault::NotFound)
        ));
    }
}
