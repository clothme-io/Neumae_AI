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
        .route(
            "/api/v1/account/models/versions/{id}/artifact",
            get(artifact_status),
        )
        .route(
            "/api/v1/account/models/versions/{id}/artifact/verify",
            post(artifact_verify),
        )
        .route(
            "/api/v1/account/models/versions/{id}/artifact/chunks/{index}",
            get(artifact_download).put(artifact_upload),
        )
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

async fn artifact_status(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<impl IntoResponse> {
    Ok(Json(
        a.store.artifact_status(a.session(&headers)?, id).await?,
    ))
}
async fn artifact_verify(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<StatusCode> {
    a.store.artifact_verify(a.mutation(&headers)?, id).await?;
    Ok(StatusCode::ACCEPTED)
}
async fn artifact_upload(
    State(a): State<Accounts>,
    Path((id, index)): Path<(Uuid, u32)>,
    request: axum::extract::Request,
) -> ApiResult<StatusCode> {
    let raw = a.mutation(request.headers())?.to_owned();
    if request
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        != Some("application/octet-stream")
    {
        return Err(Fault::Invalid);
    }
    let bytes = axum::body::to_bytes(request.into_body(), crate::accounts::artifacts::CHUNK_SIZE)
        .await
        .map_err(|_| Fault::Invalid)?;
    a.store.artifact_upload(&raw, id, index, bytes).await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn artifact_download(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((id, index)): Path<(Uuid, u32)>,
) -> ApiResult<Response> {
    let (bytes, hash) = a
        .store
        .artifact_download(a.session(&headers).ok(), id, index)
        .await?;
    Ok((
        [
            (
                header::CONTENT_TYPE,
                HeaderValue::from_static("application/octet-stream"),
            ),
            (
                header::CONTENT_DISPOSITION,
                HeaderValue::from_static("attachment"),
            ),
            (
                axum::http::HeaderName::from_static("x-artifact-sha256"),
                HeaderValue::from_str(&hash).expect("hex digest"),
            ),
        ],
        bytes,
    )
        .into_response())
}
