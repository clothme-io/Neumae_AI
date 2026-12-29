use super::*;
use crate::accounts::lab_records as lab;

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/records/{kind}",
            get(list).post(create),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/records/{kind}/{id}",
            get(detail),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/records/{kind}/{id}/versions",
            post(append),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/records/{kind}/{id}/versions/{version}",
            get(content),
        )
}
async fn list(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, kind)): Path<(Uuid, Uuid, String)>,
) -> ApiResult<Json<lab::Listing>> {
    Ok(Json(
        a.store
            .lab_record_list(a.session(&headers)?, (tenant, workspace), &kind)
            .await?,
    ))
}
async fn create(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, kind)): Path<(Uuid, Uuid, String)>,
    Json(input): Json<lab::Create>,
) -> ApiResult<Json<lab::Detail>> {
    Ok(Json(
        a.store
            .lab_record_create(a.mutation(&headers)?, (tenant, workspace), &kind, input)
            .await?,
    ))
}
async fn detail(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, kind, id)): Path<(Uuid, Uuid, String, Uuid)>,
) -> ApiResult<Json<lab::Detail>> {
    Ok(Json(
        a.store
            .lab_record_detail(a.session(&headers)?, (tenant, workspace), &kind, id)
            .await?,
    ))
}
async fn append(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, kind, id)): Path<(Uuid, Uuid, String, Uuid)>,
    Json(input): Json<lab::Append>,
) -> ApiResult<Json<lab::Detail>> {
    Ok(Json(
        a.store
            .lab_record_append(a.mutation(&headers)?, (tenant, workspace), &kind, id, input)
            .await?,
    ))
}
async fn content(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, kind, id, version)): Path<(Uuid, Uuid, String, Uuid, Uuid)>,
) -> ApiResult<Json<lab::Content>> {
    Ok(Json(
        a.store
            .lab_record_content(
                a.session(&headers)?,
                (tenant, workspace),
                &kind,
                id,
                version,
            )
            .await?,
    ))
}
