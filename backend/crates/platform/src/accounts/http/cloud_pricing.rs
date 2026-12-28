use super::*;
use crate::accounts::{cloud_pricing as pricing, store::QuoteAction};

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/pricing/policies",get(policies))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/pricing/budget",get(budget).patch(set_budget))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/pricing/compare",post(compare))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/quotes",get(quotes).post(create_quote))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/quotes/{quote}",get(quote))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/quotes/{quote}/accept",post(accept))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/quotes/{quote}/release",post(release))
}

async fn policies(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Vec<pricing::Policy>>> {
    Ok(Json(
        a.store
            .cloud_pricing_policies(a.session(&headers)?, scope)
            .await?,
    ))
}
async fn budget(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<pricing::Budget>> {
    Ok(Json(
        a.store
            .cloud_tenant_budget(a.session(&headers)?, scope)
            .await?,
    ))
}
async fn set_budget(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
    Json(input): Json<pricing::BudgetInput>,
) -> ApiResult<Json<pricing::Budget>> {
    Ok(Json(
        a.store
            .cloud_tenant_budget_set(a.mutation(&headers)?, scope, input)
            .await?,
    ))
}
async fn compare(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(input): Json<pricing::CompareInput>,
) -> ApiResult<Json<Vec<pricing::Estimate>>> {
    Ok(Json(
        a.store
            .cloud_compare(a.mutation(&headers)?, (t, w), p, s, input)
            .await?,
    ))
}
async fn quotes(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s)): Path<(Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<Vec<pricing::Quote>>> {
    Ok(Json(
        a.store
            .cloud_quotes(a.session(&headers)?, (t, w), p, s)
            .await?,
    ))
}
async fn create_quote(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(input): Json<pricing::QuoteInput>,
) -> ApiResult<Json<pricing::Quote>> {
    Ok(Json(
        a.store
            .cloud_quote_create(a.mutation(&headers)?, (t, w), p, s, input)
            .await?,
    ))
}
async fn quote(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s, q)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<pricing::Quote>> {
    Ok(Json(
        a.store
            .cloud_quote(a.session(&headers)?, (t, w), (p, s, q), QuoteAction::Read)
            .await?,
    ))
}
async fn accept(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s, q)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<pricing::Quote>> {
    Ok(Json(
        a.store
            .cloud_quote(
                a.mutation(&headers)?,
                (t, w),
                (p, s, q),
                QuoteAction::Accept,
            )
            .await?,
    ))
}
async fn release(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s, q)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<pricing::Quote>> {
    Ok(Json(
        a.store
            .cloud_quote(
                a.mutation(&headers)?,
                (t, w),
                (p, s, q),
                QuoteAction::Release,
            )
            .await?,
    ))
}
