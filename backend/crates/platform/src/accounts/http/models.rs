use super::*;
use crate::accounts::models as m;
pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/models/manage", get(state))
        .route("/api/v1/account/models/projects", post(create))
        .route(
            "/api/v1/account/models/projects/{id}/versions",
            post(version),
        )
        .route("/api/v1/account/models/versions/{id}/actions", post(action))
        .route("/api/v1/account/models/registry", get(registry))
}
async fn state(State(a): State<Accounts>, headers: HeaderMap) -> ApiResult<Json<m::State>> {
    Ok(Json(a.store.model_state(a.session(&headers)?).await?))
}
async fn create(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Json(input): Json<m::ProjectInput>,
) -> ApiResult<StatusCode> {
    a.store.model_create(a.mutation(&headers)?, input).await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn version(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<m::VersionInput>,
) -> ApiResult<StatusCode> {
    a.store
        .model_version(a.mutation(&headers)?, id, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn action(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<m::Action>,
) -> ApiResult<StatusCode> {
    a.store
        .model_action(a.mutation(&headers)?, id, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn registry(State(a): State<Accounts>) -> ApiResult<Json<Vec<m::PublicRelease>>> {
    Ok(Json(a.store.model_registry().await?))
}
