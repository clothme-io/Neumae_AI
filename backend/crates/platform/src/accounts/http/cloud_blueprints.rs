use super::*;
use crate::accounts::cloud_blueprints as blueprints;

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/templates",get(templates))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/environments/{environment}/blueprints/preview",post(preview))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/environments/{environment}/blueprints",get(list).post(create))
        .route("/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects/{project}/environments/{environment}/blueprints/{blueprint}",get(detail))
}

async fn templates(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Vec<blueprints::Template>>> {
    Ok(Json(
        a.store.cloud_templates(a.session(&headers)?, scope).await?,
    ))
}

async fn preview(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, e)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(spec): Json<blueprints::Spec>,
) -> ApiResult<Json<blueprints::Preview>> {
    Ok(Json(
        a.store
            .cloud_blueprint_preview(a.mutation(&headers)?, (t, w), (p, e), spec)
            .await?,
    ))
}

async fn create(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, e)): Path<(Uuid, Uuid, Uuid, Uuid)>,
    Json(input): Json<blueprints::Create>,
) -> ApiResult<Json<blueprints::Blueprint>> {
    Ok(Json(
        a.store
            .cloud_blueprint_create(a.mutation(&headers)?, (t, w), (p, e), input)
            .await?,
    ))
}

async fn list(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, e)): Path<(Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<Vec<blueprints::Blueprint>>> {
    Ok(Json(
        a.store
            .cloud_blueprints(a.session(&headers)?, (t, w), (p, e))
            .await?,
    ))
}

async fn detail(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((t, w, p, e, b)): Path<(Uuid, Uuid, Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<blueprints::Blueprint>> {
    Ok(Json(
        a.store
            .cloud_blueprint(a.session(&headers)?, (t, w), (p, e, b))
            .await?,
    ))
}
