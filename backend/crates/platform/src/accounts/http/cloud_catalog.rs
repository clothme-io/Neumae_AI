use super::*;
use crate::cloud_catalog::{CatalogPage, PageQuery, Provider};

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/providers",get(providers))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/providers/{provider}/offers",get(offers))
}

async fn providers(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Vec<Provider>>> {
    Ok(Json(
        a.store.cloud_providers(a.session(&headers)?, scope).await?,
    ))
}

async fn offers(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, provider)): Path<(Uuid, Uuid, String)>,
    page: Result<Query<PageQuery>, axum::extract::rejection::QueryRejection>,
) -> ApiResult<Json<CatalogPage>> {
    let Query(page) = page.map_err(|_| Fault::Invalid)?;
    Ok(Json(
        a.store
            .cloud_catalog_page(a.session(&headers)?, (t, w), &provider, page)
            .await?,
    ))
}
