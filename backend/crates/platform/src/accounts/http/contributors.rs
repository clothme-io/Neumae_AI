use super::*;
use crate::accounts::contributors as c;

pub(super) fn applicant_routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/contributors/me", get(state))
        .route("/api/v1/account/contributors/applications", post(submit))
        .route(
            "/api/v1/account/contributors/application/{id}/actions",
            post(applicant_action),
        )
        .route("/api/v1/account/contributors/profile", patch(profile))
        .route("/api/v1/account/contributors/directory", get(directory))
}
pub(super) fn routes() -> Router<Accounts> {
    applicant_routes()
        .route("/api/v1/account/contributors/review", get(review))
        .route(
            "/api/v1/account/contributors/review/{id}/actions",
            post(review_action),
        )
        .route("/api/v1/account/contributors/members", get(members))
        .route(
            "/api/v1/account/contributors/members/{id}/designation",
            patch(designation),
        )
}
async fn state(State(a): State<Accounts>, headers: HeaderMap) -> ApiResult<Json<c::State>> {
    Ok(Json(a.store.contributor_state(a.session(&headers)?).await?))
}
async fn submit(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Json(input): Json<c::ApplicationInput>,
) -> ApiResult<Json<c::ApplicantView>> {
    Ok(Json(
        a.store
            .submit_contributor(a.mutation(&headers)?, input)
            .await?,
    ))
}
async fn applicant_action(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<c::Action>,
) -> ApiResult<StatusCode> {
    a.store
        .contributor_applicant_action(a.mutation(&headers)?, id, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn review(
    State(a): State<Accounts>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<c::ReviewView>>> {
    Ok(Json(
        a.store.contributor_review(a.session(&headers)?).await?,
    ))
}
async fn review_action(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<c::Action>,
) -> ApiResult<StatusCode> {
    a.store
        .contributor_review_action(a.mutation(&headers)?, id, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn profile(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Json(input): Json<c::ProfileInput>,
) -> ApiResult<StatusCode> {
    a.store
        .update_contributor_profile(a.mutation(&headers)?, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn directory(State(a): State<Accounts>) -> ApiResult<Json<Vec<c::PublicProfile>>> {
    Ok(Json(a.store.contributor_directory().await?))
}
async fn members(
    State(a): State<Accounts>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<c::Profile>>> {
    Ok(Json(
        a.store.contributor_members(a.session(&headers)?).await?,
    ))
}
async fn designation(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<c::Designation>,
) -> ApiResult<StatusCode> {
    a.store
        .contributor_designation(a.mutation(&headers)?, id, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
