use super::*;
use crate::accounts::cloud_plans as plans;

type Scope = (Uuid, Uuid);

pub(super) fn fault(error: sqlx::Error) -> Fault {
    if let sqlx::Error::Database(db) = &error {
        match db.code().as_deref() {
            Some("42501") => return Fault::Forbidden,
            Some("P0002") => return Fault::NotFound,
            Some("P0001" | "23505") => return Fault::Conflict,
            Some("22023" | "23502" | "23514") => return Fault::Invalid,
            _ => {}
        }
    }
    error.into()
}

pub(super) async fn response<T: serde::de::DeserializeOwned>(
    tx: Tx<'_>,
    body: String,
) -> Result<T, Fault> {
    let record = serde_json::from_str(&body).map_err(|_| Fault::Unavailable)?;
    tx.commit().await?;
    Ok(record)
}

impl Store {
    pub(super) async fn cloud_scope(&self, raw: &str, (tenant, _): Scope) -> Result<Tx<'_>, Fault> {
        if self.service != Service::Cloud {
            return Err(Fault::NotFound);
        }
        let (mut tx, actor) = self.authenticated(raw).await?;
        Self::lock_tenant(&mut tx, tenant).await?;
        Self::scope(&mut tx, &actor, tenant).await?;
        Ok(tx)
    }

    pub async fn cloud_projects(
        &self,
        raw: &str,
        scope: Scope,
    ) -> Result<Vec<plans::ProjectRecord>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_projects($1,$2)::text")
            .bind(scope.0)
            .bind(scope.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_project(
        &self,
        raw: &str,
        scope: Scope,
        project: Uuid,
    ) -> Result<plans::ProjectDetail, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_project($1,$2,$3)::text")
            .bind(scope.0)
            .bind(scope.1)
            .bind(project)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_project_create(
        &self,
        raw: &str,
        scope: Scope,
        input: plans::ProjectCreate,
    ) -> Result<plans::ProjectDetail, Fault> {
        plans::request_id(input.request_id)?;
        plans::project_kind(&input.kind)?;
        plans::threshold(&input.budget_threshold)?;
        let name = plans::plan_name(&input.name, 80)?;
        let budget = plans::budget(&input.budget_usd_minor)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_project_create($1,$2,$3,$4,$5,$6,$7)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(input.request_id)
        .bind(name)
        .bind(input.kind)
        .bind(budget)
        .bind(input.budget_threshold)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_project_update(
        &self,
        raw: &str,
        scope: Scope,
        project: Uuid,
        input: plans::ProjectUpdate,
    ) -> Result<plans::ProjectDetail, Fault> {
        plans::threshold(&input.budget_threshold)?;
        let name = plans::plan_name(&input.name, 80)?;
        let budget = plans::budget(&input.budget_usd_minor)?;
        let version = plans::version(&input.expected_version)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_project_update($1,$2,$3,$4,$5,$6,$7)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(project)
        .bind(version)
        .bind(name)
        .bind(budget)
        .bind(input.budget_threshold)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_environment_create(
        &self,
        raw: &str,
        scope: Scope,
        project: Uuid,
        input: plans::EnvironmentCreate,
    ) -> Result<plans::EnvironmentRecord, Fault> {
        plans::request_id(input.request_id)?;
        let name = plans::plan_name(&input.name, 64)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_environment_create($1,$2,$3,$4,$5)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(project)
        .bind(input.request_id)
        .bind(name)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_environment_update(
        &self,
        raw: &str,
        scope: Scope,
        project: Uuid,
        environment: Uuid,
        input: plans::EnvironmentUpdate,
    ) -> Result<plans::EnvironmentRecord, Fault> {
        let name = plans::plan_name(&input.name, 64)?;
        let version = plans::version(&input.expected_version)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_environment_update($1,$2,$3,$4,$5,$6)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(project)
        .bind(environment)
        .bind(version)
        .bind(name)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_service_create(
        &self,
        raw: &str,
        scope: Scope,
        project: Uuid,
        input: plans::ServiceCreate,
    ) -> Result<plans::ServiceRecord, Fault> {
        plans::request_id(input.request_id)?;
        plans::service_kind(&input.kind)?;
        plans::preferences(&input.provider_preference, &input.region_preference)?;
        let name = plans::plan_name(&input.name, 80)?;
        let budget = plans::budget(&input.budget_usd_minor)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_service_create($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(project)
        .bind(input.environment_id)
        .bind(input.request_id)
        .bind(name)
        .bind(input.kind)
        .bind(input.provider_preference)
        .bind(input.region_preference)
        .bind(budget)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_service_update(
        &self,
        raw: &str,
        scope: Scope,
        project: Uuid,
        service: Uuid,
        input: plans::ServiceUpdate,
    ) -> Result<plans::ServiceRecord, Fault> {
        plans::preferences(&input.provider_preference, &input.region_preference)?;
        let name = plans::plan_name(&input.name, 80)?;
        let budget = plans::budget(&input.budget_usd_minor)?;
        let version = plans::version(&input.expected_version)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_service_update($1,$2,$3,$4,$5,$6,$7,$8,$9)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(project)
        .bind(service)
        .bind(version)
        .bind(name)
        .bind(input.provider_preference)
        .bind(input.region_preference)
        .bind(budget)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn fixture(store: &Store, path: &str) -> (String, Context) {
        let subject = Uuid::new_v4().to_string();
        let raw = store
            .login(
                "https://cloud-plan-fixture.invalid",
                &subject,
                &format!("{subject}@fixture.invalid"),
                "Cloud plan fixture",
                true,
            )
            .await
            .unwrap();
        let scope = store
            .complete(
                &raw,
                Onboarding {
                    path: path.into(),
                    workspace_name: "Cloud plan workspace".into(),
                    focus: String::new(),
                    preference: String::new(),
                },
            )
            .await
            .unwrap();
        (raw, scope)
    }

    #[tokio::test]
    #[ignore = "requires disposable migrated Cloud database"]
    async fn real_cloud_plan_isolation_and_versions() {
        let pool = PgPool::connect(&std::env::var("NEUMAE_BE02_TEST_CLOUD_URL").unwrap())
            .await
            .unwrap();
        let store = Store::new(pool, Service::Cloud);
        let (a, sa) = fixture(&store, "developer").await;
        let (b, sb) = fixture(&store, "developer").await;
        let (personal, sp) = fixture(&store, "personal").await;
        let scope = (sa.tenant_id, sa.workspace_id);
        let other = (sb.tenant_id, sb.workspace_id);
        let key = Uuid::new_v4();
        let create = || plans::ProjectCreate {
            request_id: key,
            name: "Test project".into(),
            kind: "web-application".into(),
            budget_usd_minor: "10000".into(),
            budget_threshold: "80".into(),
        };
        let first = store
            .cloud_project_create(&a, scope, create())
            .await
            .unwrap();
        let second = store
            .cloud_project_create(&a, scope, create())
            .await
            .unwrap();
        assert_eq!(first.project.id, second.project.id);
        assert_eq!(first.environments.len(), 3);
        let mut altered = create();
        altered.name = "Different".into();
        assert!(matches!(
            store.cloud_project_create(&a, scope, altered).await,
            Err(Fault::Conflict)
        ));
        assert!(matches!(
            store
                .cloud_projects(&personal, (sp.tenant_id, sp.workspace_id))
                .await,
            Err(Fault::NotFound)
        ));
        assert!(matches!(
            store.cloud_project(&b, other, first.project.id).await,
            Err(Fault::NotFound)
        ));
        assert!(store.cloud_projects(&b, other).await.unwrap().is_empty());
        let p = first.project.id;
        let first_env = first.environments[0].id;
        let environment = store
            .cloud_environment_create(
                &a,
                scope,
                p,
                plans::EnvironmentCreate {
                    request_id: Uuid::new_v4(),
                    name: "Testing".into(),
                },
            )
            .await
            .unwrap();
        assert_eq!(environment.kind, "custom");
        let updated = store
            .cloud_environment_update(
                &a,
                scope,
                p,
                environment.id,
                plans::EnvironmentUpdate {
                    expected_version: "1".into(),
                    name: "QA".into(),
                },
            )
            .await
            .unwrap();
        assert_eq!(updated.version, "2");
        let new_service = || plans::ServiceCreate {
            request_id: Uuid::new_v4(),
            environment_id: first_env,
            name: "API".into(),
            kind: "app".into(),
            provider_preference: "recommend".into(),
            region_preference: "canada".into(),
            budget_usd_minor: "2000".into(),
        };
        let service = store
            .cloud_service_create(&a, scope, p, new_service())
            .await
            .unwrap();
        assert_eq!(service.state, "planned");
        let other_project = store
            .cloud_project_create(
                &b,
                other,
                plans::ProjectCreate {
                    request_id: Uuid::new_v4(),
                    ..create()
                },
            )
            .await
            .unwrap();
        let mut bad = new_service();
        bad.environment_id = other_project.environments[0].id;
        assert!(matches!(
            store.cloud_service_create(&a, scope, p, bad).await,
            Err(Fault::NotFound)
        ));
        let update = || plans::ServiceUpdate {
            expected_version: "1".into(),
            name: "API v2".into(),
            provider_preference: "digitalocean".into(),
            region_preference: "canada".into(),
            budget_usd_minor: "2500".into(),
        };
        let (x, y) = tokio::join!(
            store.cloud_service_update(&a, scope, p, service.id, update()),
            store.cloud_service_update(&a, scope, p, service.id, update())
        );
        assert!(matches!(
            (x, y),
            (Ok(_), Err(Fault::Conflict)) | (Err(Fault::Conflict), Ok(_))
        ));
        let renamed = store
            .cloud_project_update(
                &a,
                scope,
                p,
                plans::ProjectUpdate {
                    expected_version: "1".into(),
                    name: "Renamed".into(),
                    budget_usd_minor: "20000".into(),
                    budget_threshold: "50".into(),
                },
            )
            .await
            .unwrap();
        assert_eq!(renamed.project.version, "2");
        assert_eq!(renamed.services.len(), 1);
        assert_eq!(renamed.services[0].version, "2");
        assert_eq!(renamed.environments.len(), 4);
    }
}
