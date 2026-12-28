use super::{
    cloud_plans::{fault, response},
    *,
};
use crate::accounts::{cloud_plans as plans, cloud_pricing as pricing};

impl Store {
    pub async fn cloud_pricing_policies(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
    ) -> Result<Vec<pricing::Policy>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_pricing_policies($1,$2)::text")
            .bind(scope.0)
            .bind(scope.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_compare(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        p: Uuid,
        s: Uuid,
        input: pricing::CompareInput,
    ) -> Result<Vec<pricing::Estimate>, Fault> {
        input.validate()?;
        let payload = serde_json::to_string(&input.selections).map_err(|_| Fault::Invalid)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_pricing_compare($1,$2,$3,$4,$5::text::jsonb)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(p)
        .bind(s)
        .bind(payload)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_quote_create(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        p: Uuid,
        s: Uuid,
        input: pricing::QuoteInput,
    ) -> Result<pricing::Quote, Fault> {
        plans::request_id(input.request_id)?;
        input.selection.validate()?;
        let payload = serde_json::to_string(&input.selection).map_err(|_| Fault::Invalid)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar(
            "SELECT public.neumae_cloud_quote_create($1,$2,$3,$4,$5,$6::text::jsonb)::text",
        )
        .bind(scope.0)
        .bind(scope.1)
        .bind(p)
        .bind(s)
        .bind(input.request_id)
        .bind(payload)
        .fetch_one(&mut *tx)
        .await
        .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_quotes(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        p: Uuid,
        s: Uuid,
    ) -> Result<Vec<pricing::Quote>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_quotes($1,$2,$3,$4)::text")
            .bind(scope.0)
            .bind(scope.1)
            .bind(p)
            .bind(s)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub(crate) async fn cloud_quote(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        path: (Uuid, Uuid, Uuid),
        action: QuoteAction,
    ) -> Result<pricing::Quote, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let sql = match action {
            QuoteAction::Read => "SELECT public.neumae_cloud_quote($1,$2,$3,$4,$5)::text",
            QuoteAction::Accept => "SELECT public.neumae_cloud_quote_accept($1,$2,$3,$4,$5)::text",
            QuoteAction::Release => {
                "SELECT public.neumae_cloud_quote_release($1,$2,$3,$4,$5)::text"
            }
        };
        let body = sqlx::query_scalar(sql)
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

    pub async fn cloud_tenant_budget(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
    ) -> Result<pricing::Budget, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_tenant_budget($1,$2)::text")
            .bind(scope.0)
            .bind(scope.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_tenant_budget_set(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        input: pricing::BudgetInput,
    ) -> Result<pricing::Budget, Fault> {
        let (version, limit) = input.validate()?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_tenant_budget_set($1,$2,$3,$4)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(version)
                .bind(limit)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }
}

pub(crate) enum QuoteAction {
    Read,
    Accept,
    Release,
}
