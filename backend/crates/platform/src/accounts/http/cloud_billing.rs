use super::*;
use crate::accounts::cloud_billing as billing;

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/billing/reservations",post(reserve))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/billing/reservations/{reservation}/close",post(close))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/billing/reservations/{reservation}",get(detail))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/billing/periods/{period}",get(period))
}

async fn reserve(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
    Json(input): Json<billing::ReserveInput>,
) -> ApiResult<Json<billing::Reservation>> {
    Ok(Json(
        a.store
            .cloud_billing_reserve(a.mutation(&headers)?, scope, input)
            .await?,
    ))
}

async fn close(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, r)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<billing::Reservation>> {
    Ok(Json(
        a.store
            .cloud_billing_close(a.mutation(&headers)?, (t, w), r)
            .await?,
    ))
}

async fn detail(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, r)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<billing::Detail>> {
    Ok(Json(
        a.store
            .cloud_billing_detail(a.session(&headers)?, (t, w), r)
            .await?,
    ))
}

async fn period(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p)): Path<(Uuid, Uuid, String)>,
) -> ApiResult<Json<billing::Period>> {
    Ok(Json(
        a.store
            .cloud_billing_period(a.session(&headers)?, (t, w), &p)
            .await?,
    ))
}
