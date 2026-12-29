use super::*;
use crate::accounts::{
    artifacts::{CHUNK_SIZE, checksum},
    lab_artifacts as lab,
};
use axum::body::Bytes;

type Scope = (Uuid, Uuid);
const MANIFEST: &str = "SELECT id,kind,title,source,license_note,previous_id,byte_count::text,sha256,state,uploaded_bytes::text,next_chunk::text,created_at::text FROM lab_private_artifacts WHERE tenant_id=$1 AND workspace_id=$2";
row!(
    lab::Manifest,
    id,
    kind,
    title,
    source,
    license_note,
    previous_id,
    byte_count,
    sha256,
    state,
    uploaded_bytes,
    next_chunk,
    created_at
);

impl Store {
    pub async fn lab_artifacts_list(&self, raw: &str, scope: Scope) -> Result<lab::Listing, Fault> {
        let (mut tx, _, _) = self.lab_scope(raw, scope, "dataset").await?;
        let artifacts = sqlx::query_as(&format!("{MANIFEST} ORDER BY created_at DESC,id"))
            .bind(scope.0)
            .bind(scope.1)
            .fetch_all(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(lab::Listing {
            available: self.artifacts.is_some(),
            artifacts,
        })
    }

    pub async fn lab_artifacts_create(
        &self,
        raw: &str,
        scope: Scope,
        input: lab::Create,
    ) -> Result<lab::Manifest, Fault> {
        let size = input.validate()?;
        let (mut tx, actor, write) = self
            .lab_scope(raw, scope, lab::record_kind(&input.kind)?)
            .await?;
        if !write {
            return Err(Fault::Forbidden);
        }
        self.artifacts.as_ref().ok_or(Fault::Unavailable)?;
        if let Some(previous_id) = input.previous_id {
            let valid: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM lab_private_artifacts WHERE id=$1 AND tenant_id=$2 AND workspace_id=$3 AND owner_id=$4 AND kind=$5 AND state='verified')")
                .bind(previous_id).bind(scope.0).bind(scope.1).bind(actor.identity.id).bind(&input.kind)
                .fetch_one(&mut *tx).await?;
            if !valid {
                return Err(Fault::NotFound);
            }
        }
        let id = Uuid::new_v4();
        sqlx::query("INSERT INTO lab_private_artifacts(id,tenant_id,workspace_id,owner_id,kind,title,source,license_note,previous_id,byte_count,sha256) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)")
            .bind(id).bind(scope.0).bind(scope.1).bind(actor.identity.id).bind(&input.kind)
            .bind(&input.title).bind(&input.source).bind(&input.license_note).bind(input.previous_id)
            .bind(size).bind(&input.sha256).execute(&mut *tx).await.map_err(|err| {
                if matches!(&err, sqlx::Error::Database(e) if e.is_check_violation()) {
                    Fault::Conflict
                } else {
                    err.into()
                }
            })?;
        audit(
            &mut tx,
            actor.identity.id,
            Some(scope.0),
            "lab.artifact.created",
            Some(id),
        )
        .await?;
        let result = sqlx::query_as(&format!("{MANIFEST} AND id=$3"))
            .bind(scope.0)
            .bind(scope.1)
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        tx.commit().await?;
        Ok(result)
    }

    async fn lab_artifact_scope(
        &self,
        raw: &str,
        scope: Scope,
        id: Uuid,
        writing: bool,
    ) -> Result<(Tx<'_>, lab::Manifest), Fault> {
        let (mut tx, actor, _) = self.lab_scope(raw, scope, "dataset").await?;
        let item: lab::Manifest = sqlx::query_as(&format!("{MANIFEST} AND id=$3"))
            .bind(scope.0)
            .bind(scope.1)
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
        if writing {
            let allowed: bool =
                sqlx::query_scalar("SELECT neumae_lab_artifact_access($1,$2,$3,$4,true)")
                    .bind(scope.0)
                    .bind(scope.1)
                    .bind(actor.identity.id)
                    .bind(&item.kind)
                    .fetch_one(&mut *tx)
                    .await?;
            if !allowed {
                return Err(Fault::Forbidden);
            }
        }
        Ok((tx, item))
    }

    pub async fn lab_artifact_upload(
        &self,
        raw: &str,
        scope: Scope,
        id: Uuid,
        index: u32,
        bytes: Bytes,
    ) -> Result<(), Fault> {
        let (mut tx, item) = self.lab_artifact_scope(raw, scope, id, true).await?;
        let storage = self.artifacts.as_ref().ok_or(Fault::Unavailable)?;
        let size = item
            .byte_count
            .parse::<i64>()
            .map_err(|_| Fault::Unavailable)?;
        let next = item
            .next_chunk
            .parse::<u32>()
            .map_err(|_| Fault::Unavailable)?;
        if bytes.len() != lab::chunk_length(size, index)? {
            return Err(Fault::Invalid);
        }
        if item.state != "uploading" || index > next {
            return Err(Fault::Conflict);
        }
        let hash = checksum(&bytes);
        if index < next {
            let prior: String = sqlx::query_scalar("SELECT sha256 FROM lab_private_artifact_chunks WHERE artifact_id=$1 AND chunk_index=$2")
                .bind(id).bind(index as i32).fetch_one(&mut *tx).await?;
            if prior != hash {
                return Err(Fault::Conflict);
            }
        } else {
            let length = bytes.len() as i32;
            storage.put(id, index, bytes).await?;
            sqlx::query("INSERT INTO lab_private_artifact_chunks(artifact_id,chunk_index,chunk_bytes,sha256) VALUES($1,$2,$3,$4)")
                .bind(id).bind(index as i32).bind(length).bind(hash).execute(&mut *tx).await?;
            sqlx::query("UPDATE lab_private_artifacts SET next_chunk=next_chunk+1,uploaded_bytes=uploaded_bytes+$2 WHERE id=$1")
                .bind(id).bind(i64::from(length)).execute(&mut *tx).await?;
        }
        tx.commit().await?;
        Ok(())
    }

    pub async fn lab_artifact_verify(
        &self,
        raw: &str,
        scope: Scope,
        id: Uuid,
    ) -> Result<(), Fault> {
        let (mut tx, item) = self.lab_artifact_scope(raw, scope, id, true).await?;
        let storage = self.artifacts.clone().ok_or(Fault::Unavailable)?;
        let size = item
            .byte_count
            .parse::<i64>()
            .map_err(|_| Fault::Unavailable)?;
        let attempt = Uuid::new_v4();
        let changed = sqlx::query("UPDATE lab_private_artifacts SET state='verifying',attempt=$2,lease_until=now()+interval '5 minutes' WHERE id=$1 AND uploaded_bytes=$3 AND (state='uploading' OR (state='verifying' AND lease_until<now()))")
            .bind(id).bind(attempt).bind(size).execute(&mut *tx).await?.rows_affected();
        if changed != 1 {
            return Err(Fault::Conflict);
        }
        let chunks: Vec<(i32, i32, String)> = sqlx::query_as("SELECT chunk_index,chunk_bytes,sha256 FROM lab_private_artifact_chunks WHERE artifact_id=$1 ORDER BY chunk_index")
            .bind(id).fetch_all(&mut *tx).await?;
        tx.commit().await?;
        let store = self.clone();
        let raw = raw.to_owned();
        tokio::spawn(async move {
            let mut hash = Sha256::new();
            let mut count = 0i64;
            let mut state = "verified";
            for (n, (index, length, expected)) in chunks.into_iter().enumerate() {
                // Recheck current membership/ownership before each object read.
                let Ok((mut check, _)) = store.lab_artifact_scope(&raw, scope, id, true).await
                else {
                    return;
                };
                let active: Result<bool, _> = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM lab_private_artifacts WHERE id=$1 AND attempt=$2 AND state='verifying' AND lease_until>now())")
                    .bind(id).bind(attempt).fetch_one(&mut *check).await;
                if !matches!(active, Ok(true)) || check.commit().await.is_err() {
                    return;
                }
                match storage.get(id, index as u32).await {
                    Ok(bytes)
                        if index as usize == n
                            && bytes.len() == length as usize
                            && checksum(&bytes) == expected =>
                    {
                        count += i64::from(length);
                        hash.update(&bytes);
                    }
                    Ok(_) => {
                        state = "failed";
                        break;
                    }
                    Err(_) => {
                        state = "uploading";
                        break;
                    }
                }
            }
            if state == "verified"
                && (count != size || format!("{:x}", hash.finalize()) != item.sha256)
            {
                state = "failed";
            }
            let Ok((mut tx, _)) = store.lab_artifact_scope(&raw, scope, id, true).await else {
                return;
            };
            if sqlx::query("UPDATE lab_private_artifacts SET state=$3,attempt=NULL,lease_until=NULL WHERE id=$1 AND attempt=$2 AND lease_until>now()")
                .bind(id).bind(attempt).bind(state).execute(&mut *tx).await.is_ok()
            {
                let _ = tx.commit().await;
            }
        });
        Ok(())
    }

    pub async fn lab_artifact_download(
        &self,
        raw: &str,
        scope: Scope,
        id: Uuid,
        index: u32,
    ) -> Result<(Bytes, String), Fault> {
        if u64::from(index) * CHUNK_SIZE as u64 >= lab::MAX_BYTES as u64 {
            return Err(Fault::Invalid);
        }
        let (mut tx, item) = self.lab_artifact_scope(raw, scope, id, false).await?;
        if item.state != "verified" {
            return Err(Fault::NotFound);
        }
        let (length, hash): (i32, String) = sqlx::query_as("SELECT chunk_bytes,sha256 FROM lab_private_artifact_chunks WHERE artifact_id=$1 AND chunk_index=$2")
            .bind(id).bind(index as i32).fetch_one(&mut *tx).await?;
        let storage = self.artifacts.as_ref().ok_or(Fault::Unavailable)?;
        let bytes = storage.get(id, index).await?;
        if bytes.len() != length as usize || checksum(&bytes) != hash {
            return Err(Fault::Unavailable);
        }
        tx.commit().await?;
        Ok((bytes, hash))
    }

    pub async fn lab_artifact_revoke(
        &self,
        raw: &str,
        scope: Scope,
        id: Uuid,
    ) -> Result<(), Fault> {
        let (mut tx, _) = self.lab_artifact_scope(raw, scope, id, true).await?;
        sqlx::query("UPDATE lab_private_artifacts SET state='revoked',attempt=NULL,lease_until=NULL WHERE id=$1")
            .bind(id).execute(&mut *tx).await?;
        tx.commit().await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::accounts::artifacts::tests::Memory;
    use std::sync::Arc;

    #[tokio::test]
    #[ignore = "requires disposable Foundation database and migration owner"]
    async fn real_database_lab_private_artifacts() {
        let pool = PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_URL").unwrap())
            .await
            .unwrap();
        let owner =
            PgPool::connect(&std::env::var("NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL").unwrap())
                .await
                .unwrap();
        // On this disposable database only, emulate the previous schema.
        // Restore the column before asserting the new startup gate.
        sqlx::query("ALTER TABLE lab_private_artifacts RENAME COLUMN revoked_at TO fixture_old")
            .execute(&owner)
            .await
            .unwrap();
        let stale = Store::for_labs(pool.clone()).await;
        sqlx::query("ALTER TABLE lab_private_artifacts RENAME COLUMN fixture_old TO revoked_at")
            .execute(&owner)
            .await
            .unwrap();
        assert_eq!(
            stale.err().as_deref(),
            Some("Labs artifact retention migration required")
        );
        let labs = Store::for_labs(pool.clone())
            .await
            .unwrap()
            .with_artifacts(Some(Arc::new(Memory::default())));
        let subject = Uuid::new_v4().to_string();
        let issuer = "https://lab-artifact-fixture.invalid";
        let token = labs
            .login(
                issuer,
                &subject,
                &format!("{subject}@fixture.invalid"),
                "Artifact fixture",
                true,
            )
            .await
            .unwrap();
        let identity = labs.account(&token).await.unwrap().identity.id;
        sqlx::query("INSERT INTO contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline) VALUES($1,$2,'Artifact fixture',ARRAY['data-contributor'],'data-contributor')")
            .bind(Uuid::new_v4()).bind(identity).execute(&owner).await.unwrap();
        let scope = labs
            .complete(
                &token,
                Onboarding {
                    path: "data-contributor".into(),
                    workspace_name: "Private artifacts".into(),
                    focus: String::new(),
                    preference: String::new(),
                },
            )
            .await
            .unwrap();
        let scope = (scope.tenant_id, scope.workspace_id);
        let bytes = Bytes::from_static(b"synthetic test dataset");
        let manifest = labs
            .lab_artifacts_create(
                &token,
                scope,
                lab::Create {
                    kind: "dataset".into(),
                    title: "Synthetic test".into(),
                    source: "Generated fixture".into(),
                    license_note: "Synthetic fixture permission".into(),
                    previous_id: None,
                    byte_count: bytes.len().to_string(),
                    sha256: checksum(&bytes),
                },
            )
            .await
            .unwrap();
        let id = manifest.id;
        assert!(matches!(
            labs.lab_artifact_download(&token, scope, id, 0).await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            labs.lab_artifact_upload(&token, scope, id, 1, bytes.clone())
                .await,
            Err(Fault::Invalid)
        ));
        labs.lab_artifact_upload(&token, scope, id, 0, bytes.clone())
            .await
            .unwrap();
        labs.lab_artifact_upload(&token, scope, id, 0, bytes.clone())
            .await
            .unwrap();
        assert!(matches!(
            labs.lab_artifact_upload(&token, scope, id, 0, Bytes::from(vec![0; bytes.len()]))
                .await,
            Err(Fault::Conflict)
        ));
        labs.lab_artifact_verify(&token, scope, id).await.unwrap();
        tokio::time::timeout(std::time::Duration::from_secs(5), async {
            loop {
                let list = labs.lab_artifacts_list(&token, scope).await.unwrap();
                if list.artifacts[0].state == "verified" {
                    break;
                }
                tokio::time::sleep(std::time::Duration::from_millis(20)).await;
            }
        })
        .await
        .unwrap();
        assert_eq!(
            labs.lab_artifact_download(&token, scope, id, 0)
                .await
                .unwrap()
                .0,
            bytes
        );
        let subject = Uuid::new_v4().to_string();
        let peer = labs
            .login(
                issuer,
                &subject,
                &format!("{subject}@fixture.invalid"),
                "Peer fixture",
                true,
            )
            .await
            .unwrap();
        let peer_id = labs.account(&peer).await.unwrap().identity.id;
        sqlx::query("INSERT INTO contributor_profiles(id,identity_id,display_name,disciplines,primary_discipline) VALUES($1,$2,'Peer fixture',ARRAY['data-contributor'],'data-contributor')")
            .bind(Uuid::new_v4()).bind(peer_id).execute(&owner).await.unwrap();
        sqlx::query("INSERT INTO account_memberships(id,tenant_id,identity_id,role) VALUES($1,$2,$3,'member')")
            .bind(Uuid::new_v4()).bind(scope.0).bind(peer_id).execute(&owner).await.unwrap();
        sqlx::query("INSERT INTO account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES($1,$2,$3)")
            .bind(scope.0).bind(scope.1).bind(peer_id).execute(&owner).await.unwrap();
        assert!(
            labs.lab_artifacts_list(&peer, scope)
                .await
                .unwrap()
                .artifacts
                .is_empty()
        );
        assert!(matches!(
            labs.lab_artifact_download(&peer, scope, id, 0).await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            labs.lab_artifact_revoke(&peer, scope, id).await,
            Err(Fault::NotFound)
        ));
        labs.lab_artifact_revoke(&token, scope, id).await.unwrap();
        assert!(matches!(
            labs.lab_artifact_download(&token, scope, id, 0).await,
            Err(Fault::NotFound)
        ));
        // Repeating revoke is safe and must not change the retention timestamp.
        let revoked_at: String = {
            let (mut tx, _) = labs
                .lab_artifact_scope(&token, scope, id, true)
                .await
                .unwrap();
            let timestamp = sqlx::query_scalar(
                "SELECT revoked_at::text FROM lab_private_artifacts WHERE id=$1",
            )
            .bind(id)
            .fetch_one(&mut *tx)
            .await
            .unwrap();
            tx.commit().await.unwrap();
            timestamp
        };
        labs.lab_artifact_revoke(&token, scope, id).await.unwrap();
        let (mut tx, _) = labs
            .lab_artifact_scope(&token, scope, id, true)
            .await
            .unwrap();
        let repeated: String =
            sqlx::query_scalar("SELECT revoked_at::text FROM lab_private_artifacts WHERE id=$1")
                .bind(id)
                .fetch_one(&mut *tx)
                .await
                .unwrap();
        assert_eq!(revoked_at, repeated);
        let result = sqlx::query("UPDATE lab_private_artifacts SET state='verified' WHERE id=$1")
            .bind(id)
            .execute(&mut *tx)
            .await;
        assert!(
            matches!(result, Err(sqlx::Error::Database(e)) if e.code().as_deref() == Some("42501"))
        );
        tx.rollback().await.unwrap();
        let reserved: i64 = sqlx::query_scalar("SELECT reserved_bytes FROM lab_artifact_reservations WHERE dimension='contributor' AND subject=$1")
            .bind(identity).fetch_one(&owner).await.unwrap();
        assert_eq!(reserved, bytes.len() as i64);

        // Give the same contributor a second authorized tenant and race declared
        // allocations across both scopes. No large data or paid storage is used.
        let second = labs
            .complete(
                &peer,
                Onboarding {
                    path: "data-contributor".into(),
                    workspace_name: "Second private tenant".into(),
                    focus: String::new(),
                    preference: String::new(),
                },
            )
            .await
            .unwrap();
        let second = (second.tenant_id, second.workspace_id);
        assert_ne!(scope.0, second.0);
        sqlx::query("INSERT INTO account_memberships(id,tenant_id,identity_id,role) VALUES($1,$2,$3,'member')")
            .bind(Uuid::new_v4()).bind(second.0).bind(identity).execute(&owner).await.unwrap();
        sqlx::query("INSERT INTO account_workspace_memberships(tenant_id,workspace_id,identity_id) VALUES($1,$2,$3)")
            .bind(second.0).bind(second.1).bind(identity).execute(&owner).await.unwrap();
        let create = || lab::Create {
            kind: "dataset".into(),
            title: "Concurrent reservation".into(),
            source: "Synthetic metadata only".into(),
            license_note: "Synthetic fixture permission".into(),
            previous_id: None,
            byte_count: lab::MAX_BYTES.to_string(),
            sha256: "0".repeat(64),
        };
        let (a, b, c, d) = tokio::join!(
            labs.lab_artifacts_create(&token, scope, create()),
            labs.lab_artifacts_create(&token, scope, create()),
            labs.lab_artifacts_create(&token, second, create()),
            labs.lab_artifacts_create(&token, second, create())
        );
        let mut admitted = 0;
        let mut blocked = 0;
        for result in [a, b, c, d] {
            match result {
                Ok(_) => admitted += 1,
                Err(Fault::Conflict) => blocked += 1,
                _ => panic!("Unexpected concurrent reservation outcome"),
            }
        }
        assert_eq!((admitted, blocked), (3, 1));
        let total: (i64, i32) = sqlx::query_as("SELECT reserved_bytes,reserved_versions FROM lab_artifact_reservations WHERE dimension='contributor' AND subject=$1")
            .bind(identity).fetch_one(&owner).await.unwrap();
        assert_eq!(total, (reserved + 3 * lab::MAX_BYTES, 4));
        let tenant_total: (i64, i64) = sqlx::query_as("SELECT sum(reserved_bytes)::bigint,sum(reserved_versions)::bigint FROM lab_artifact_reservations WHERE dimension='tenant' AND subject IN ($1,$2)")
            .bind(scope.0).bind(second.0).fetch_one(&owner).await.unwrap();
        assert_eq!(tenant_total, (total.0, i64::from(total.1)));
        assert!(
            labs.lab_artifacts_list(&peer, second)
                .await
                .unwrap()
                .artifacts
                .is_empty()
        );
    }
}
