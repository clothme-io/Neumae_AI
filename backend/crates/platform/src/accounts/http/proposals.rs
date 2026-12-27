use super::*;
use crate::accounts::proposals as p;
pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route("/api/v1/account/proposals", get(list).post(create))
        .route("/api/v1/account/proposals/review", get(queue))
        .route("/api/v1/account/proposals/{id}", get(detail))
        .route("/api/v1/account/proposals/{id}/revisions", post(revise))
        .route("/api/v1/account/proposals/{id}/actions", post(action))
        .route("/api/v1/account/proposals/{id}/comments", post(comment))
}
async fn list(State(a): State<Accounts>, h: HeaderMap) -> ApiResult<Json<Vec<p::Summary>>> {
    Ok(Json(a.store.proposal_list(a.session(&h)?).await?))
}
async fn queue(State(a): State<Accounts>, h: HeaderMap) -> ApiResult<Json<Vec<p::QueueItem>>> {
    Ok(Json(a.store.proposal_queue(a.session(&h)?).await?))
}
async fn create(
    State(a): State<Accounts>,
    h: HeaderMap,
    Json(input): Json<p::Create>,
) -> ApiResult<Json<p::Detail>> {
    Ok(Json(a.store.proposal_create(a.mutation(&h)?, input).await?))
}
async fn detail(
    State(a): State<Accounts>,
    h: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<p::Detail>> {
    Ok(Json(a.store.proposal_detail(a.session(&h)?, id).await?))
}
async fn revise(
    State(a): State<Accounts>,
    h: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<p::Revise>,
) -> ApiResult<StatusCode> {
    a.store.proposal_revise(a.mutation(&h)?, id, input).await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn action(
    State(a): State<Accounts>,
    h: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<p::Action>,
) -> ApiResult<StatusCode> {
    a.store.proposal_action(a.mutation(&h)?, id, input).await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn comment(
    State(a): State<Accounts>,
    h: HeaderMap,
    Path(id): Path<Uuid>,
    Json(input): Json<p::CommentInput>,
) -> ApiResult<StatusCode> {
    a.store.proposal_comment(a.mutation(&h)?, id, input).await?;
    Ok(StatusCode::NO_CONTENT)
}
