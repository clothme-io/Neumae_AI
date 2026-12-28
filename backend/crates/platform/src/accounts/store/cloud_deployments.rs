use super::{
    cloud_plans::{fault, response},
    *,
};
use crate::accounts::cloud_deployments as deployments;

type Scope = (Uuid, Uuid);
type ServicePath = (Uuid, Uuid);
type DeploymentPath = (Uuid, Uuid, Uuid);

impl Store {
    pub async fn cloud_credential_slots(
        &self,
        raw: &str,
        scope: Scope,
    ) -> Result<Vec<deployments::CredentialSlot>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_credential_slots($1,$2)::text")
            .bind(scope.0)
            .bind(scope.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_credential_slot_create(
        &self,
        raw: &str,
        scope: Scope,
        input: deployments::CredentialCreate,
    ) -> Result<deployments::CredentialSlot, Fault> {
        input.validate()?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_credential_slot_create($1,$2,$3,$4)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(input.request_id)
                .bind(input.provider)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_credential_slot_revoke(
        &self,
        raw: &str,
        scope: Scope,
        slot: Uuid,
    ) -> Result<deployments::CredentialSlot, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_credential_slot_revoke($1,$2,$3)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(slot)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_deployment_create(
        &self,
        raw: &str,
        scope: Scope,
        path: ServicePath,
        input: deployments::Create,
    ) -> Result<deployments::Deployment, Fault> {
        let slot = input.validate()?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_deployment_create($1,$2,$3,$4,$5,$6,$7,$8)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(path.0)
        .bind(path.1)
        .bind(input.request_id)
        .bind(input.quote_id)
        .bind(input.mode)
        .bind(slot)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_deployments(
        &self,
        raw: &str,
        scope: Scope,
        path: ServicePath,
    ) -> Result<Vec<deployments::Deployment>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_deployments($1,$2,$3,$4)::text")
            .bind(scope.0)
            .bind(scope.1)
            .bind(path.0)
            .bind(path.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_deployment(
        &self,
        raw: &str,
        scope: Scope,
        path: DeploymentPath,
        cancel: bool,
    ) -> Result<deployments::Deployment, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let query = if cancel {
            "SELECT public.neumae_cloud_deployment_cancel($1,$2,$3,$4,$5)::text"
        } else {
            "SELECT public.neumae_cloud_deployment($1,$2,$3,$4,$5)::text"
        };
        let body = sqlx::query_scalar(query)
            .bind(scope.0)
            .bind(scope.1)
            .bind(path.0)
            .bind(path.1)
            .bind(path.2)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_deployment_events(
        &self,
        raw: &str,
        scope: Scope,
        path: DeploymentPath,
    ) -> Result<Vec<deployments::Event>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_deployment_events($1,$2,$3,$4,$5)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(path.0)
                .bind(path.1)
                .bind(path.2)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }
}
