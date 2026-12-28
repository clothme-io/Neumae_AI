use super::*;
use crate::accounts::cloud_deployments as deployments;

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/credential-slots",get(slots).post(create_slot))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/credential-slots/{slot}/revoke",post(revoke_slot))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/deployments",get(list).post(create))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/deployments/{deployment}",get(detail))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/deployments/{deployment}/events",get(events))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}/deployments/{deployment}/cancel",post(cancel))
}

async fn slots(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Vec<deployments::CredentialSlot>>> {
    Ok(Json(
        a.store
            .cloud_credential_slots(a.session(&headers)?, scope)
            .await?,
    ))
}

async fn create_slot(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
    Json(input): Json<deployments::CredentialCreate>,
) -> ApiResult<Json<deployments::CredentialSlot>> {
    Ok(Json(
        a.store
            .cloud_credential_slot_create(a.mutation(&headers)?, scope, input)
            .await?,
    ))
}

async fn revoke_slot(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, s)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<deployments::CredentialSlot>> {
    Ok(Json(
        a.store
            .cloud_credential_slot_revoke(a.mutation(&headers)?, (t, w), s)
            .await?,
    ))
}

async fn list(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s)): Path<(Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<Vec<deployments::Deployment>>> {
    Ok(Json(
        a.store
            .cloud_deployments(a.session(&headers)?, (t, w), (p, s))
            .await?,
    ))
}

async fn create(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(input): Json<deployments::Create>,
) -> ApiResult<Json<deployments::Deployment>> {
    Ok(Json(
        a.store
            .cloud_deployment_create(a.mutation(&headers)?, (t, w), (p, s), input)
            .await?,
    ))
}

async fn detail(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s, d)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<deployments::Deployment>> {
    Ok(Json(
        a.store
            .cloud_deployment(a.session(&headers)?, (t, w), (p, s, d), false)
            .await?,
    ))
}

async fn events(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s, d)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<Vec<deployments::Event>>> {
    Ok(Json(
        a.store
            .cloud_deployment_events(a.session(&headers)?, (t, w), (p, s, d))
            .await?,
    ))
}

async fn cancel(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s, d)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<deployments::Deployment>> {
    Ok(Json(
        a.store
            .cloud_deployment(a.mutation(&headers)?, (t, w), (p, s, d), true)
            .await?,
    ))
}
