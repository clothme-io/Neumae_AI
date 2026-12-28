use super::{
    cloud_plans::{fault, response},
    *,
};
use crate::accounts::cloud_billing as billing;

type Scope = (Uuid, Uuid);

impl Store {
    pub async fn cloud_billing_reserve(
        &self,
        raw: &str,
        scope: Scope,
        input: billing::ReserveInput,
    ) -> Result<billing::Reservation, Fault> {
        input.validate()?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_billing_reserve($1,$2,$3,$4)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(input.request_id)
                .bind(input.deployment_id)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_billing_close(
        &self,
        raw: &str,
        scope: Scope,
        reservation: Uuid,
    ) -> Result<billing::Reservation, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_billing_close($1,$2,$3)::text")
            .bind(scope.0)
            .bind(scope.1)
            .bind(reservation)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_billing_detail(
        &self,
        raw: &str,
        scope: Scope,
        reservation: Uuid,
    ) -> Result<billing::Detail, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_billing_receipts($1,$2,$3)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(reservation)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_billing_period(
        &self,
        raw: &str,
        scope: Scope,
        period: &str,
    ) -> Result<billing::Period, Fault> {
        billing::validate_period(period)?;
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_billing_period($1,$2,$3)::text")
            .bind(scope.0)
            .bind(scope.1)
            .bind(period)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }
}
