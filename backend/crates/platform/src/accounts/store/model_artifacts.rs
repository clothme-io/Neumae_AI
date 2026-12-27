use super::*;
use crate::accounts::artifacts::{CHUNK_SIZE, MAX_BYTES, checksum};
use axum::body::Bytes;
use serde::Serialize;

#[derive(Serialize)]
pub struct ArtifactProgress {
    pub state: String,
    pub next_chunk: String,
    pub uploaded_bytes: String,
    pub chunk_bytes: String,
    pub available: bool,
}
impl Store {
    async fn artifact_draft(
        &self,
        raw: &str,
        id: Uuid,
    ) -> Result<(Tx<'_>, u64, String, Uuid), Fault> {
        let (mut tx, a, roles) = self.model_actor(raw).await?;
        if !roles.iter().any(|r| r == "model-author") {
            return Err(Fault::Forbidden);
        }
        let (size,sha,format):(String,String,String)=sqlx::query_as("SELECT v.artifact_bytes,v.artifact_sha256,v.artifact_format FROM model_versions v JOIN model_projects p ON p.id=v.model_id WHERE v.id=$1 AND v.status='draft' AND p.owner_id=$2 FOR UPDATE OF v")
            .bind(id).bind(a.identity.id).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        let size = size.parse::<u64>().map_err(|_| Fault::Invalid)?;
        if size > MAX_BYTES || !matches!(format.as_str(), "safetensors" | "gguf") {
            return Err(Fault::Invalid);
        }
        Ok((tx, size, sha, a.identity.id))
    }
    pub async fn artifact_status(&self, raw: &str, id: Uuid) -> Result<ArtifactProgress, Fault> {
        let (mut tx, _, _) = self.model_actor(raw).await?;
        let (state,next,uploaded,format,size):(String,i32,i64,String,String)=sqlx::query_as("SELECT coalesce(a.state,'not-uploaded'),coalesce(a.next_chunk,0),coalesce(a.uploaded_bytes,0),v.artifact_format,v.artifact_bytes FROM model_versions v LEFT JOIN model_artifacts a ON a.version_id=v.id WHERE v.id=$1")
            .bind(id).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        tx.commit().await?;
        Ok(ArtifactProgress {
            state,
            next_chunk: next.to_string(),
            uploaded_bytes: uploaded.to_string(),
            chunk_bytes: CHUNK_SIZE.to_string(),
            available: self.artifacts.is_some()
                && matches!(format.as_str(), "safetensors" | "gguf")
                && size.parse::<u64>().is_ok_and(|n| n <= MAX_BYTES),
        })
    }
    pub async fn artifact_upload(
        &self,
        raw: &str,
        id: Uuid,
        index: u32,
        bytes: Bytes,
    ) -> Result<(), Fault> {
        let (mut tx, size, _, actor) = self.artifact_draft(raw, id).await?;
        let storage = self.artifacts.as_ref().ok_or(Fault::Unavailable)?;
        let offset = u64::from(index) * CHUNK_SIZE as u64;
        if offset >= size || bytes.len() as u64 != (size - offset).min(CHUNK_SIZE as u64) {
            return Err(Fault::Invalid);
        }
        sqlx::query("INSERT INTO model_artifacts(version_id) VALUES($1) ON CONFLICT DO NOTHING")
            .bind(id)
            .execute(&mut *tx)
            .await?;
        let (state, next): (String, i32) =
            sqlx::query_as("SELECT state,next_chunk FROM model_artifacts WHERE version_id=$1")
                .bind(id)
                .fetch_one(&mut *tx)
                .await?;
        if state != "uploading" || index > next as u32 {
            return Err(Fault::Conflict);
        }
        let hash = checksum(&bytes);
        if index < next as u32 {
            let prior: String = sqlx::query_scalar(
                "SELECT sha256 FROM model_artifact_chunks WHERE version_id=$1 AND chunk_index=$2",
            )
            .bind(id)
            .bind(index as i32)
            .fetch_one(&mut *tx)
            .await?;
            if prior != hash {
                return Err(Fault::Conflict);
            }
            tx.commit().await?;
            return Ok(());
        }
        let length = bytes.len() as i32;
        storage.put(id, index, bytes).await?;
        sqlx::query("INSERT INTO model_artifact_chunks(version_id,chunk_index,chunk_bytes,sha256) VALUES($1,$2,$3,$4)").bind(id).bind(index as i32).bind(length).bind(hash).execute(&mut *tx).await?;
        sqlx::query("UPDATE model_artifacts SET next_chunk=next_chunk+1,uploaded_bytes=uploaded_bytes+$2 WHERE version_id=$1").bind(id).bind(i64::from(length)).execute(&mut *tx).await?;
        if index == 0 {
            audit(
                &mut tx,
                actor,
                None,
                "model.artifact_upload_started",
                Some(id),
            )
            .await?;
        }
        if offset + length as u64 == size {
            audit(
                &mut tx,
                actor,
                None,
                "model.artifact_upload_completed",
                Some(id),
            )
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }
    pub async fn artifact_verify(&self, raw: &str, id: Uuid) -> Result<(), Fault> {
        let (mut tx, size, sha, actor) = self.artifact_draft(raw, id).await?;
        let storage = self.artifacts.clone().ok_or(Fault::Unavailable)?;
        let attempt = Uuid::new_v4();
        let changed=sqlx::query("UPDATE model_artifacts SET state='verifying',attempt=$2,lease_until=now()+interval '5 minutes' WHERE version_id=$1 AND uploaded_bytes=$3 AND (state='uploading' OR (state='verifying' AND lease_until<now()))").bind(id).bind(attempt).bind(size as i64).execute(&mut *tx).await?.rows_affected();
        if changed == 0 {
            return Err(Fault::Conflict);
        }
        let chunks:Vec<(i32,i32,String)>=sqlx::query_as("SELECT chunk_index,chunk_bytes,sha256 FROM model_artifact_chunks WHERE version_id=$1 ORDER BY chunk_index").bind(id).fetch_all(&mut *tx).await?;
        audit(
            &mut tx,
            actor,
            None,
            "model.artifact_verification_started",
            Some(id),
        )
        .await?;
        tx.commit().await?;
        let store = self.clone();
        let raw = raw.to_owned();
        tokio::spawn(async move {
            let mut hasher = Sha256::new();
            let mut total = 0u64;
            let mut state = "verified";
            for (n, (index, length, hash)) in chunks.into_iter().enumerate() {
                if n % 8 == 0 && store.artifact_renew(&raw, id, attempt).await.is_err() {
                    return;
                }
                match storage.get(id, index as u32).await {
                    Ok(bytes)
                        if index as usize == n
                            && bytes.len() == length as usize
                            && checksum(&bytes) == hash =>
                    {
                        total += bytes.len() as u64;
                        hasher.update(&bytes);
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
            if state == "verified" && (total != size || format!("{:x}", hasher.finalize()) != sha) {
                state = "failed";
            }
            let _ = store.artifact_finish(&raw, id, attempt, state).await;
        });
        Ok(())
    }
    async fn artifact_renew(&self, raw: &str, id: Uuid, attempt: Uuid) -> Result<(), Fault> {
        let (mut tx, _, _, _) = self.artifact_draft(raw, id).await?;
        let changed=sqlx::query("UPDATE model_artifacts SET lease_until=now()+interval '5 minutes' WHERE version_id=$1 AND attempt=$2 AND lease_until>now()").bind(id).bind(attempt).execute(&mut *tx).await?.rows_affected();
        if changed == 0 {
            return Err(Fault::Conflict);
        }
        tx.commit().await?;
        Ok(())
    }
    async fn artifact_finish(
        &self,
        raw: &str,
        id: Uuid,
        attempt: Uuid,
        state: &str,
    ) -> Result<(), Fault> {
        let (mut tx, _, _, actor) = self.artifact_draft(raw, id).await?;
        let changed=sqlx::query("UPDATE model_artifacts SET state=$3,attempt=NULL,lease_until=NULL WHERE version_id=$1 AND attempt=$2 AND lease_until>now()").bind(id).bind(attempt).bind(state).execute(&mut *tx).await?.rows_affected();
        if changed == 0 {
            return Err(Fault::Conflict);
        }
        let event = match state {
            "verified" => "model.artifact_verified",
            "failed" => "model.artifact_verification_failed",
            _ => "model.artifact_verification_retry",
        };
        audit(&mut tx, actor, None, event, Some(id)).await?;
        tx.commit().await?;
        Ok(())
    }
    pub async fn artifact_download(
        &self,
        raw: Option<&str>,
        id: Uuid,
        index: u32,
    ) -> Result<(Bytes, String), Fault> {
        if self.service != Service::Foundation || index >= 8192 {
            return Err(Fault::NotFound);
        }
        // Public policy exposes only verified, published versions. Private access is scoped by existing release roles and RLS.
        let mut tx = self.begin().await?;
        let public: bool =
            sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM model_public_releases WHERE id=$1)")
                .bind(id)
                .fetch_one(&mut *tx)
                .await?;
        if !public {
            tx.commit().await?;
            tx = self.model_actor(raw.ok_or(Fault::NotFound)?).await?.0;
        }
        let (length,hash):(i32,String)=sqlx::query_as("SELECT c.chunk_bytes,c.sha256 FROM model_artifact_chunks c JOIN model_artifacts a ON a.version_id=c.version_id WHERE c.version_id=$1 AND c.chunk_index=$2 AND a.state='verified'").bind(id).bind(index as i32).fetch_optional(&mut *tx).await?.ok_or(Fault::NotFound)?;
        tx.commit().await?;
        let storage = self.artifacts.as_ref().ok_or(Fault::Unavailable)?;
        let bytes = storage.get(id, index).await?;
        if bytes.len() != length as usize || checksum(&bytes) != hash {
            return Err(Fault::Unavailable);
        }
        Ok((bytes, hash))
    }
}
