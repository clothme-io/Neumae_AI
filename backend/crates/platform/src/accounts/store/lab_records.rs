use super::*;
use crate::accounts::lab_records as lab;

type Scope = (Uuid, Uuid);
const SUMMARY: &str = "SELECT r.id,r.title,r.created_at::text,(SELECT max(v.version_number)::text FROM lab_record_versions v WHERE (v.tenant_id,v.workspace_id,v.kind,v.record_id)=(r.tenant_id,r.workspace_id,r.kind,r.id)) AS latest_version FROM lab_records r WHERE r.tenant_id=$1 AND r.workspace_id=$2 AND r.kind=$3";
const VERSION: &str = "SELECT id,version_number::text,source,sha256,octet_length(content)::text AS byte_count,created_at::text FROM lab_record_versions WHERE tenant_id=$1 AND workspace_id=$2 AND kind=$3 AND record_id=$4";
row!(lab::Summary, id, title, latest_version, created_at);
row!(
    lab::Version,
    id,
    version_number,
    source,
    sha256,
    byte_count,
    created_at
);

impl Store {
    pub(super) async fn lab_scope(
        &self,
        raw: &str,
        scope: Scope,
        kind: &str,
    ) -> Result<(Tx<'_>, Actor, bool), Fault> {
        if self.audience != Audience::Labs || self.service != Service::Foundation {
            return Err(Fault::NotFound);
        }
        lab::kind(kind)?;
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, scope.0).await?;
        Self::scope(&mut tx, &actor, scope.0).await?;
        let read: bool = sqlx::query_scalar("SELECT neumae_lab_record_access($1,$2,$3,false)")
            .bind(scope.0)
            .bind(scope.1)
            .bind(kind)
            .fetch_one(&mut *tx)
            .await?;
        if !read {
            return Err(Fault::Forbidden);
        }
        let write = sqlx::query_scalar("SELECT neumae_lab_record_access($1,$2,$3,true)")
            .bind(scope.0)
            .bind(scope.1)
            .bind(kind)
            .fetch_one(&mut *tx)
            .await?;
        Ok((tx, actor, write))
    }

    pub async fn lab_record_list(
        &self,
        raw: &str,
        scope: Scope,
        kind: &str,
    ) -> Result<lab::Listing, Fault> {
        let (mut tx, _, can_write) = self.lab_scope(raw, scope, kind).await?;
        let records = sqlx::query_as(&format!("{SUMMARY} ORDER BY r.created_at DESC,r.id"))
            .bind(scope.0)
            .bind(scope.1)
            .bind(kind)
            .fetch_all(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(lab::Listing { can_write, records })
    }

    pub async fn lab_record_detail(
        &self,
        raw: &str,
        scope: Scope,
        kind: &str,
        id: Uuid,
    ) -> Result<lab::Detail, Fault> {
        let (mut tx, _, can_write) = self.lab_scope(raw, scope, kind).await?;
        let summary = sqlx::query_as(&format!("{SUMMARY} AND r.id=$4"))
            .bind(scope.0)
            .bind(scope.1)
            .bind(kind)
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        let versions = sqlx::query_as(&format!("{VERSION} ORDER BY version_number::integer DESC"))
            .bind(scope.0)
            .bind(scope.1)
            .bind(kind)
            .bind(id)
            .fetch_all(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(lab::Detail {
            summary,
            versions,
            can_write,
        })
    }

    pub async fn lab_record_content(
        &self,
        raw: &str,
        scope: Scope,
        kind: &str,
        id: Uuid,
        version: Uuid,
    ) -> Result<lab::Content, Fault> {
        let (mut tx, _, _) = self.lab_scope(raw, scope, kind).await?;
        let metadata = sqlx::query_as(&format!("{VERSION} AND id=$5"))
            .bind(scope.0)
            .bind(scope.1)
            .bind(kind)
            .bind(id)
            .bind(version)
            .fetch_one(&mut *tx)
            .await?;
        let content = sqlx::query_scalar("SELECT content FROM lab_record_versions WHERE tenant_id=$1 AND workspace_id=$2 AND kind=$3 AND record_id=$4 AND id=$5")
            .bind(scope.0).bind(scope.1).bind(kind).bind(id).bind(version)
            .fetch_one(&mut *tx).await?;
        tx.commit().await?;
        Ok(lab::Content {
            version: metadata,
            content,
        })
    }

    async fn lab_capacity(tx: &mut Tx<'_>, scope: Scope, kind: &str) -> Result<(), Fault> {
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM lab_record_versions WHERE tenant_id=$1 AND workspace_id=$2 AND kind=$3")
            .bind(scope.0).bind(scope.1).bind(kind).fetch_one(&mut **tx).await?;
        if count >= lab::MAX_WORKSPACE_VERSIONS {
            return Err(Fault::Conflict);
        }
        Ok(())
    }

    pub async fn lab_record_create(
        &self,
        raw: &str,
        scope: Scope,
        kind: &str,
        input: lab::Create,
    ) -> Result<lab::Detail, Fault> {
        lab::validate(input.request_id, &input.source, &input.content)?;
        let title = input.title.trim();
        if !super::super::contributors::text(title, 2, 80) || title.chars().any(char::is_control) {
            return Err(Fault::Invalid);
        }
        let id = input.request_id;
        let (mut tx, actor, write) = self.lab_scope(raw, scope, kind).await?;
        if !write {
            return Err(Fault::Forbidden);
        }
        let existing: Option<(String, Uuid, String, String)> = sqlx::query_as("SELECT r.title,r.created_by,v.source,v.content FROM lab_records r JOIN lab_record_versions v ON (v.tenant_id,v.workspace_id,v.kind,v.record_id)=(r.tenant_id,r.workspace_id,r.kind,r.id) WHERE r.tenant_id=$1 AND r.workspace_id=$2 AND r.kind=$3 AND r.id=$4 AND v.version_number=1")
            .bind(scope.0).bind(scope.1).bind(kind).bind(id).fetch_optional(&mut *tx).await?;
        if let Some((old_title, creator, source, content)) = existing {
            if old_title != title
                || creator != actor.identity.id
                || source != input.source
                || content != input.content
            {
                return Err(Fault::Conflict);
            }
        } else {
            Self::lab_capacity(&mut tx, scope, kind).await?;
            let count: i64 = sqlx::query_scalar("SELECT count(*) FROM lab_records WHERE tenant_id=$1 AND workspace_id=$2 AND kind=$3")
                .bind(scope.0).bind(scope.1).bind(kind).fetch_one(&mut *tx).await?;
            if count >= lab::MAX_RECORDS {
                return Err(Fault::Conflict);
            }
            sqlx::query("INSERT INTO lab_records(tenant_id,workspace_id,kind,id,title,created_by) VALUES($1,$2,$3,$4,$5,$6)")
                .bind(scope.0).bind(scope.1).bind(kind).bind(id).bind(title).bind(actor.identity.id)
                .execute(&mut *tx).await?;
            sqlx::query("INSERT INTO lab_record_versions(tenant_id,workspace_id,kind,record_id,id,version_number,source,content,sha256,created_by) VALUES($1,$2,$3,$4,$5,1,$6,$7,$8,$9)")
                .bind(scope.0).bind(scope.1).bind(kind).bind(id).bind(id).bind(&input.source)
                .bind(&input.content).bind(digest(&input.content)).bind(actor.identity.id)
                .execute(&mut *tx).await?;
            audit(
                &mut tx,
                actor.identity.id,
                Some(scope.0),
                "lab.record.created",
                Some(id),
            )
            .await?;
        }
        tx.commit().await?;
        self.lab_record_detail(raw, scope, kind, id).await
    }

    pub async fn lab_record_append(
        &self,
        raw: &str,
        scope: Scope,
        kind: &str,
        id: Uuid,
        input: lab::Append,
    ) -> Result<lab::Detail, Fault> {
        lab::validate(input.request_id, &input.source, &input.content)?;
        let expected = lab::expected(&input.expected_version)?;
        let (mut tx, actor, write) = self.lab_scope(raw, scope, kind).await?;
        if !write {
            return Err(Fault::Forbidden);
        }
        let latest: i32 = sqlx::query_scalar("SELECT version_number FROM lab_record_versions WHERE tenant_id=$1 AND workspace_id=$2 AND kind=$3 AND record_id=$4 ORDER BY version_number DESC LIMIT 1")
            .bind(scope.0).bind(scope.1).bind(kind).bind(id).fetch_one(&mut *tx).await?;
        let previous: Option<(i32, Uuid, String, String)> = sqlx::query_as("SELECT version_number,created_by,source,content FROM lab_record_versions WHERE tenant_id=$1 AND workspace_id=$2 AND kind=$3 AND record_id=$4 AND id=$5")
            .bind(scope.0).bind(scope.1).bind(kind).bind(id).bind(input.request_id)
            .fetch_optional(&mut *tx).await?;
        if let Some((version, creator, source, content)) = previous {
            if version != expected + 1
                || creator != actor.identity.id
                || source != input.source
                || content != input.content
            {
                return Err(Fault::Conflict);
            }
        } else {
            if latest != expected || latest >= lab::MAX_VERSIONS {
                return Err(Fault::Conflict);
            }
            Self::lab_capacity(&mut tx, scope, kind).await?;
            sqlx::query("INSERT INTO lab_record_versions(tenant_id,workspace_id,kind,record_id,id,version_number,source,content,sha256,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)")
                .bind(scope.0).bind(scope.1).bind(kind).bind(id).bind(input.request_id)
                .bind(latest + 1).bind(&input.source).bind(&input.content).bind(digest(&input.content))
                .bind(actor.identity.id).execute(&mut *tx).await?;
            audit(
                &mut tx,
                actor.identity.id,
                Some(scope.0),
                "lab.record.versioned",
                Some(id),
            )
            .await?;
        }
        tx.commit().await?;
        self.lab_record_detail(raw, scope, kind, id).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    #[ignore = "requires disposable migrated Foundation database and migration owner"]
    async fn real_database_lab_records() {
        let pool = PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_URL").unwrap())
            .await
            .unwrap();
        let owner =
            PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL").unwrap())
                .await
                .unwrap();
        let foundation = Store::new(pool.clone(), Service::Foundation);
        let labs = Store::for_labs(pool.clone()).await.unwrap();
        let subject = Uuid::new_v4().to_string();
        let email = format!("{subject}@fixture.invalid");
        let issuer = "https://lab-fixture.invalid";
        let foundation_token = foundation
            .login(issuer, &subject, &email, "Lab record fixture", true)
            .await
            .unwrap();
        let identity = foundation
            .account(&foundation_token)
            .await
            .unwrap()
            .identity
            .id;
        let labs_token = labs
            .login(issuer, &subject, &email, "Lab record fixture", true)
            .await
            .unwrap();
        let onboarding = Onboarding {
            path: "data-contributor".into(),
            workspace_name: "Private samples".into(),
            focus: String::new(),
            preference: String::new(),
        };
        assert!(matches!(
            labs.complete(&labs_token, onboarding.clone()).await,
            Err(Fault::Forbidden)
        ));
        sqlx::query("INSERT INTO contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline) VALUES($1,$2,'Lab fixture',ARRAY['data-contributor'],'data-contributor')")
            .bind(Uuid::new_v4()).bind(identity).execute(&owner).await.unwrap();
        let scope = labs.complete(&labs_token, onboarding).await.unwrap();
        let scope = (scope.tenant_id, scope.workspace_id);
        assert!(matches!(
            labs.lab_record_list(&foundation_token, scope, "dataset")
                .await,
            Err(Fault::Unauthenticated)
        ));
        assert!(matches!(
            foundation
                .lab_record_list(&foundation_token, scope, "dataset")
                .await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            labs.lab_record_list(&labs_token, scope, "research-note")
                .await,
            Err(Fault::Forbidden)
        ));
        assert!(matches!(
            labs.lab_record_list(&labs_token, (scope.0, Uuid::new_v4()), "dataset")
                .await,
            Err(Fault::Forbidden)
        ));
        let create = lab::Create {
            request_id: Uuid::new_v4(),
            title: "Synthetic fixture".into(),
            source: "Generated test sample".into(),
            content: "a,b\n1,2".into(),
        };
        let id = create.request_id;
        let first = labs
            .lab_record_create(&labs_token, scope, "dataset", create.clone())
            .await
            .unwrap();
        assert_eq!(first.summary.latest_version, "1");
        assert_eq!(first.versions[0].sha256, digest(&create.content));
        labs.lab_record_create(&labs_token, scope, "dataset", create.clone())
            .await
            .unwrap();
        let append = lab::Append {
            request_id: Uuid::new_v4(),
            expected_version: "1".into(),
            source: "Generated test revision".into(),
            content: "a,b\n3,4".into(),
        };
        let updated = labs
            .lab_record_append(&labs_token, scope, "dataset", id, append.clone())
            .await
            .unwrap();
        assert_eq!(updated.summary.latest_version, "2");
        labs.lab_record_append(&labs_token, scope, "dataset", id, append.clone())
            .await
            .unwrap();
        let stale = lab::Append {
            request_id: Uuid::new_v4(),
            ..append
        };
        assert!(matches!(
            labs.lab_record_append(&labs_token, scope, "dataset", id, stale)
                .await,
            Err(Fault::Conflict)
        ));
        let record = labs
            .lab_record_content(&labs_token, scope, "dataset", id, id)
            .await
            .unwrap();
        assert_eq!(record.content, create.content);
        let other_subject = Uuid::new_v4().to_string();
        let outsider = labs
            .login(
                issuer,
                &other_subject,
                &format!("{other_subject}@fixture.invalid"),
                "Outsider",
                true,
            )
            .await
            .unwrap();
        assert!(matches!(
            labs.lab_record_content(&outsider, scope, "dataset", id, id)
                .await,
            Err(Fault::NotFound)
        ));
        let outsider_id = labs.account(&outsider).await.unwrap().identity.id;
        sqlx::query("INSERT INTO contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline) VALUES($1,$2,'Viewer fixture',ARRAY['data-contributor'],'data-contributor')")
            .bind(Uuid::new_v4()).bind(outsider_id).execute(&owner).await.unwrap();
        sqlx::query("INSERT INTO account_memberships(id,tenant_id,identity_id,role) VALUES($1,$2,$3,'viewer')")
            .bind(Uuid::new_v4()).bind(scope.0).bind(outsider_id).execute(&owner).await.unwrap();
        sqlx::query("INSERT INTO account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES($1,$2,$3)")
            .bind(scope.0).bind(scope.1).bind(outsider_id).execute(&owner).await.unwrap();
        let viewer = labs
            .lab_record_list(&outsider, scope, "dataset")
            .await
            .unwrap();
        assert!(!viewer.can_write);
        assert_eq!(viewer.records.len(), 1);
        assert!(matches!(
            labs.lab_record_create(&outsider, scope, "dataset", create.clone())
                .await,
            Err(Fault::Forbidden)
        ));
        sqlx::query("DELETE FROM account_workspace_memberships WHERE tenant_id=$1 AND workspace_id=$2 AND identity_id=$3")
            .bind(scope.0).bind(scope.1).bind(outsider_id).execute(&owner).await.unwrap();
        assert!(matches!(
            labs.lab_record_content(&outsider, scope, "dataset", id, id)
                .await,
            Err(Fault::Forbidden)
        ));
        sqlx::query(
            "UPDATE contributor_profiles SET research_authorized=true WHERE identity_id=$1",
        )
        .bind(identity)
        .execute(&owner)
        .await
        .unwrap();
        assert!(
            labs.lab_record_list(&labs_token, scope, "research-note")
                .await
                .unwrap()
                .can_write
        );
        sqlx::query(
            "UPDATE contributor_profiles SET research_authorized=false WHERE identity_id=$1",
        )
        .bind(identity)
        .execute(&owner)
        .await
        .unwrap();
        assert!(matches!(
            labs.lab_record_list(&labs_token, scope, "research-note")
                .await,
            Err(Fault::Forbidden)
        ));
        // Even a legitimate Lab session cannot read data without the scoped transaction.
        let (mut tx, _) = labs.authenticated(&labs_token).await.unwrap();
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM lab_record_versions")
            .fetch_one(&mut *tx)
            .await
            .unwrap();
        assert_eq!(count, 0);
        assert!(
            sqlx::query("UPDATE lab_record_versions SET content='tampered'")
                .execute(&mut *tx)
                .await
                .is_err()
        );
        tx.rollback().await.unwrap();
    }
}
