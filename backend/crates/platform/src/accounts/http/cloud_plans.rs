use super::*;
use crate::accounts::cloud_plans as plans;

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects",get(list).post(create_project))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}",get(detail).patch(update_project))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/environments",post(create_environment))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/environments/{environment}",patch(update_environment))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services",post(create_service))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/services/{service}",patch(update_service))
}

async fn list(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Vec<plans::ProjectRecord>>> {
    Ok(Json(
        a.store.cloud_projects(a.session(&headers)?, scope).await?,
    ))
}
async fn detail(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<plans::ProjectDetail>> {
    Ok(Json(
        a.store
            .cloud_project(a.session(&headers)?, (t, w), p)
            .await?,
    ))
}
async fn create_project(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
    Json(input): Json<plans::ProjectCreate>,
) -> ApiResult<Json<plans::ProjectDetail>> {
    Ok(Json(
        a.store
            .cloud_project_create(a.mutation(&headers)?, scope, input)
            .await?,
    ))
}
async fn update_project(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p)): Path<(Uuid, Uuid, Uuid)>,
    Json(input): Json<plans::ProjectUpdate>,
) -> ApiResult<Json<plans::ProjectDetail>> {
    Ok(Json(
        a.store
            .cloud_project_update(a.mutation(&headers)?, (t, w), p, input)
            .await?,
    ))
}
async fn create_environment(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p)): Path<(Uuid, Uuid, Uuid)>,
    Json(input): Json<plans::EnvironmentCreate>,
) -> ApiResult<Json<plans::EnvironmentRecord>> {
    Ok(Json(
        a.store
            .cloud_environment_create(a.mutation(&headers)?, (t, w), p, input)
            .await?,
    ))
}
async fn update_environment(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, e)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(input): Json<plans::EnvironmentUpdate>,
) -> ApiResult<Json<plans::EnvironmentRecord>> {
    Ok(Json(
        a.store
            .cloud_environment_update(a.mutation(&headers)?, (t, w), p, e, input)
            .await?,
    ))
}
async fn create_service(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p)): Path<(Uuid, Uuid, Uuid)>,
    Json(input): Json<plans::ServiceCreate>,
) -> ApiResult<Json<plans::ServiceRecord>> {
    Ok(Json(
        a.store
            .cloud_service_create(a.mutation(&headers)?, (t, w), p, input)
            .await?,
    ))
}
async fn update_service(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, s)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(input): Json<plans::ServiceUpdate>,
) -> ApiResult<Json<plans::ServiceRecord>> {
    Ok(Json(
        a.store
            .cloud_service_update(a.mutation(&headers)?, (t, w), p, s, input)
            .await?,
    ))
}
