use super::{
    cloud_plans::{fault, response},
    *,
};
use crate::cloud_catalog::{CatalogPage, PageQuery, Provider};

impl Store {
    pub async fn cloud_providers(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
    ) -> Result<Vec<Provider>, Fault> {
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body = sqlx::query_scalar("SELECT public.neumae_cloud_catalog_providers($1,$2)::text")
            .bind(scope.0)
            .bind(scope.1)
            .fetch_one(&mut *tx)
            .await
            .map_err(fault)?;
        response(tx, body).await
    }

    pub async fn cloud_catalog_page(
        &self,
        raw: &str,
        scope: (Uuid, Uuid),
        provider: &str,
        page: PageQuery,
    ) -> Result<CatalogPage, Fault> {
        let offset = page.offset.unwrap_or(0);
        if offset > 10_000 || (offset > 0 && page.snapshot.is_none()) || provider.len() > 96 {
            return Err(Fault::Invalid);
        }
        let mut tx = self.cloud_scope(raw, scope).await?;
        let body =
            sqlx::query_scalar("SELECT public.neumae_cloud_catalog_offers($1,$2,$3,$4,$5)::text")
                .bind(scope.0)
                .bind(scope.1)
                .bind(provider)
                .bind(offset as i32)
                .bind(page.snapshot)
                .fetch_one(&mut *tx)
                .await
                .map_err(fault)?;
        response(tx, body).await
    }
}
