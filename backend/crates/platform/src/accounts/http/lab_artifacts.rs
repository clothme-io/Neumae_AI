use super::*;
use crate::accounts::{artifacts::CHUNK_SIZE, lab_artifacts as lab};

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/private-artifacts",
            get(list).post(create),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/private-artifacts/{id}",
            delete(revoke),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/private-artifacts/{id}/chunks/{index}",
            get(download).put(upload),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/private-artifacts/{id}/verify",
            post(verify),
        )
}
async fn list(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<lab::Listing>> {
    Ok(Json(
        a.store
            .lab_artifacts_list(a.session(&headers)?, scope)
            .await?,
    ))
}
async fn create(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(scope): Path<(Uuid, Uuid)>,
    Json(input): Json<lab::Create>,
) -> ApiResult<Json<lab::Manifest>> {
    Ok(Json(
        a.store
            .lab_artifacts_create(a.mutation(&headers)?, scope, input)
            .await?,
    ))
}
async fn upload(
    State(a): State<Accounts>,
    Path((tenant, workspace, id, index)): Path<(Uuid, Uuid, Uuid, u32)>,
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
    let bytes = axum::body::to_bytes(request.into_body(), CHUNK_SIZE)
        .await
        .map_err(|_| Fault::Invalid)?;
    a.store
        .lab_artifact_upload(&raw, (tenant, workspace), id, index, bytes)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn download(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, id, index)): Path<(Uuid, Uuid, Uuid, u32)>,
) -> ApiResult<Response> {
    let (bytes, hash) = a
        .store
        .lab_artifact_download(a.session(&headers)?, (tenant, workspace), id, index)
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
            (header::CACHE_CONTROL, HeaderValue::from_static("no-store")),
            (
                axum::http::HeaderName::from_static("x-artifact-sha256"),
                HeaderValue::from_str(&hash).expect("hex digest"),
            ),
        ],
        bytes,
    )
        .into_response())
}
async fn verify(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, id)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<StatusCode> {
    a.store
        .lab_artifact_verify(a.mutation(&headers)?, (tenant, workspace), id)
        .await?;
    Ok(StatusCode::ACCEPTED)
}
async fn revoke(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, id)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<StatusCode> {
    a.store
        .lab_artifact_revoke(a.mutation(&headers)?, (tenant, workspace), id)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
