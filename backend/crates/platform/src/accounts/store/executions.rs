use super::*;
use crate::accounts::executions::{ExecutionInput, ExecutionRecord};

fn execution_fault(error: sqlx::Error) -> Fault {
    if let sqlx::Error::Database(error) = &error {
        match error.code().as_deref() {
            Some("42501") => return Fault::Forbidden,
            Some("P0002") => return Fault::NotFound,
            Some("22023") => return Fault::Invalid,
            Some("P0001") => return Fault::Conflict,
            Some("55000") => return Fault::Unavailable,
            _ => {}
        }
    }
    error.into()
}

fn decode<T: serde::de::DeserializeOwned>(body: &str) -> Result<T, Fault> {
    serde_json::from_str(body).map_err(|_| Fault::Unavailable)
}

impl Store {
    pub async fn execution_submit(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
        input: ExecutionInput,
    ) -> Result<ExecutionRecord, Fault> {
        let [cpu, memory, disk, gpu, wall] = input.quantities().ok_or(Fault::Invalid)?;
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::scope(&mut tx, &actor, tenant).await?;
        let body: String = sqlx::query_scalar(
            "SELECT public.neumae_execution_submit($1,$2,$3,$4,$5,$6,$7,$8,$9)::text",
        )
        .bind(tenant)
        .bind(workspace)
        .bind(input.request_id)
        .bind(input.profile)
        .bind(cpu)
        .bind(memory)
        .bind(disk)
        .bind(gpu)
        .bind(wall)
        .fetch_one(&mut *tx)
        .await
        .map_err(execution_fault)?;
        let result = decode(&body)?;
        tx.commit().await?;
        Ok(result)
    }

    pub async fn execution_list(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
    ) -> Result<Vec<ExecutionRecord>, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::scope(&mut tx, &actor, tenant).await?;
        let body: String = sqlx::query_scalar("SELECT public.neumae_execution_list($1,$2)::text")
            .bind(tenant)
            .bind(workspace)
            .fetch_one(&mut *tx)
            .await
            .map_err(execution_fault)?;
        let result = decode(&body)?;
        tx.commit().await?;
        Ok(result)
    }

    pub async fn execution_get(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
        id: Uuid,
    ) -> Result<ExecutionRecord, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::scope(&mut tx, &actor, tenant).await?;
        let body: String = sqlx::query_scalar("SELECT public.neumae_execution_get($1,$2,$3)::text")
            .bind(tenant)
            .bind(workspace)
            .bind(id)
            .fetch_one(&mut *tx)
            .await
            .map_err(execution_fault)?;
        let result = decode(&body)?;
        tx.commit().await?;
        Ok(result)
    }

    pub async fn execution_cancel(
        &self,
        raw: &str,
        tenant: Uuid,
        workspace: Uuid,
        id: Uuid,
    ) -> Result<ExecutionRecord, Fault> {
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::scope(&mut tx, &actor, tenant).await?;
        let body: String =
            sqlx::query_scalar("SELECT public.neumae_execution_cancel($1,$2,$3)::text")
                .bind(tenant)
                .bind(workspace)
                .bind(id)
                .fetch_one(&mut *tx)
                .await
                .map_err(execution_fault)?;
        let result = decode(&body)?;
        tx.commit().await?;
        Ok(result)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn fixture(store: &Store) -> (String, Context) {
        let subject = Uuid::new_v4().to_string();
        let raw = store
            .login(
                "https://execution-fixture.invalid",
                &subject,
                &format!("{subject}@fixture.invalid"),
                "RT02 concurrent fixture",
                true,
            )
            .await
            .unwrap();
        let scope = store
            .complete(
                &raw,
                Onboarding {
                    path: "developer".into(),
                    workspace_name: "RT02 workspace".into(),
                    focus: String::new(),
                    preference: String::new(),
                },
            )
            .await
            .unwrap();
        (raw, scope)
    }

    fn input() -> ExecutionInput {
        ExecutionInput {
            request_id: Uuid::new_v4(),
            profile: "python-base".into(),
            cpu_millis: "500".into(),
            memory_mib: "512".into(),
            disk_mib: "128".into(),
            gpu_count: "0".into(),
            wall_seconds: "60".into(),
        }
    }

    #[tokio::test]
    #[ignore = "requires disposable migrated Cloud database and migration owner"]
    async fn real_database_concurrent_execution_admission() {
        let pool = PgPool::connect(
            &std::env::var("NEUMAE_BE02_TEST_CLOUD_URL").expect("disposable Cloud database"),
        )
        .await
        .unwrap();
        let admin = PgPool::connect(
            &std::env::var("NEUMAE_RT02_TEST_CLOUD_MIGRATION_URL").expect("disposable owner login"),
        )
        .await
        .unwrap();
        let store = Store::new(pool, Service::Cloud);
        let (a, scope_a) = fixture(&store).await;
        let (b, scope_b) = fixture(&store).await;
        assert!(matches!(
            store
                .execution_submit(&a, scope_a.tenant_id, scope_a.workspace_id, input())
                .await,
            Err(Fault::Unavailable)
        ));
        sqlx::query("UPDATE runtime_control.limits SET max_jobs=1,cpu_millis=500,memory_mib=512,disk_mib=128 WHERE scope_kind='surface'")
            .execute(&admin).await.unwrap();
        for (kind, id) in [
            ("tenant", scope_a.tenant_id),
            ("tenant", scope_b.tenant_id),
            ("workspace", scope_a.workspace_id),
            ("workspace", scope_b.workspace_id),
        ] {
            sqlx::query("INSERT INTO runtime_control.limits(scope_kind,scope_id,max_jobs,cpu_millis,memory_mib,disk_mib) VALUES ($1,$2,1,500,512,128)")
                .bind(kind).bind(id).execute(&admin).await.unwrap();
        }
        let (first, second) = tokio::join!(
            store.execution_submit(&a, scope_a.tenant_id, scope_a.workspace_id, input()),
            store.execution_submit(&b, scope_b.tenant_id, scope_b.workspace_id, input())
        );
        let (raw, own, other_raw, other_scope, winner) = match (first, second) {
            (Ok(record), Err(Fault::Conflict)) => (&a, &scope_a, &b, &scope_b, record),
            (Err(Fault::Conflict), Ok(record)) => (&b, &scope_b, &a, &scope_a, record),
            _ => panic!("surface capacity must admit exactly one competing transaction"),
        };
        assert!(matches!(
            store
                .execution_get(
                    other_raw,
                    other_scope.tenant_id,
                    other_scope.workspace_id,
                    winner.id,
                )
                .await,
            Err(Fault::NotFound)
        ));
        let dispatcher = std::env::var("NEUMAE_RT02_TEST_CLOUD_DISPATCH_URL")
            .expect("disposable dispatcher login");
        let broker = std::env::var("NEUMAE_RT02_TEST_CLOUD_AMQP_URL").expect("disposable broker");
        assert!(
            crate::runtime_dispatch::dispatch(Service::Foundation, &dispatcher, &broker)
                .await
                .is_err()
        );
        crate::runtime_dispatch::dispatch(Service::Cloud, &dispatcher, &broker)
            .await
            .unwrap();
        let published: bool = sqlx::query_scalar(
            "SELECT sent_at IS NOT NULL FROM runtime_control.outbox WHERE execution_id=$1",
        )
        .bind(winner.id)
        .fetch_one(&admin)
        .await
        .unwrap();
        assert!(published);
        let connection =
            lapin::Connection::connect(&broker, lapin::ConnectionProperties::default())
                .await
                .unwrap();
        let channel = connection.create_channel().await.unwrap();
        let message = channel
            .basic_get(
                "neumae.cloud.execution.v1",
                lapin::options::BasicGetOptions { no_ack: true },
            )
            .await
            .unwrap()
            .expect("confirmed execution notification");
        let content: serde_json::Value = serde_json::from_slice(&message.delivery.data).unwrap();
        assert_eq!(content["execution_id"], winner.id.to_string());
        assert_eq!(content["surface"], "cloud");
        assert_eq!(content.as_object().unwrap().len(), 4);
        let cancelled = store
            .execution_cancel(raw, own.tenant_id, own.workspace_id, winner.id)
            .await
            .unwrap();
        assert_eq!(cancelled.state, "cancelled");
        let retry = store
            .execution_submit(
                other_raw,
                other_scope.tenant_id,
                other_scope.workspace_id,
                input(),
            )
            .await
            .unwrap();
        assert_eq!(retry.state, "queued");
        store
            .execution_cancel(
                other_raw,
                other_scope.tenant_id,
                other_scope.workspace_id,
                retry.id,
            )
            .await
            .unwrap();
        sqlx::query("UPDATE runtime_control.limits SET max_jobs=0,cpu_millis=0,memory_mib=0,disk_mib=0 WHERE scope_kind='surface'")
            .execute(&admin).await.unwrap();
    }
}
