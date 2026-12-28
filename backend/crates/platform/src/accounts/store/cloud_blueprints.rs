use super::{
    cloud_plans::{fault, response},
    *,
};
use crate::accounts::{cloud_blueprints as blueprints, cloud_plans as plans};

impl Store {
    pub async fn cloud_templates(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
    ) -> Result<Vec<blueprints::Template>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_templates($1,$2)::text")
            .bind(scope.0)
            .bind(scope.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_blueprint_preview(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        path: (Uuid, Uuid),
        spec: blueprints::Spec,
    ) -> Result<blueprints::Preview, Fault> {
        spec.validate()?;
        let payload = serde_json::to_string(&spec).map_err(|_| Fault::Invalid)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_blueprint_preview($1,$2,$3,$4,$5::text::jsonb)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(path.0)
        .bind(path.1)
        .bind(payload)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_blueprint_create(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        path: (Uuid, Uuid),
        input: blueprints::Create,
    ) -> Result<blueprints::Blueprint, Fault> {
        plans::request_id(input.request_id)?;
        input.spec.validate()?;
        let payload = serde_json::to_string(&input.spec).map_err(|_| Fault::Invalid)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_blueprint_create($1,$2,$3,$4,$5,$6::text::jsonb)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(path.0)
        .bind(path.1)
        .bind(input.request_id)
        .bind(payload)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_blueprints(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        path: (Uuid, Uuid),
    ) -> Result<Vec<blueprints::Blueprint>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_blueprints($1,$2,$3,$4)::text")
            .bind(scope.0)
            .bind(scope.1)
            .bind(path.0)
            .bind(path.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_blueprint(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        path: (Uuid, Uuid, Uuid),
    ) -> Result<blueprints::Blueprint, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_blueprint($1,$2,$3,$4,$5)::text")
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
