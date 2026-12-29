use super::*;
use crate::accounts::executions::{ExecutionEvent, ExecutionInput, ExecutionRecord};

// Labs can inspect its own authorized execution history and cancel it.
// Submission remains disabled until the external execution provider is hardened.
pub(super) fn labs_routes() -> Router<Accounts> {
    Router::new()
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions",
            get(list),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}",
            get(detail),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}/timeline",
            get(timeline),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}/cancel",
            post(cancel),
        )
        .route("/api/v1/account/runtime/profiles", get(profiles))
}

async fn profiles(
    State(a): State<Accounts>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<crate::runtime::Profile>>> {
    a.store.account(a.session(&headers)?).await?;
    Ok(Json(crate::runtime::profiles()))
}

pub(super) fn routes() -> Router<Accounts> {
    Router::new()
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions",
            get(list).post(submit),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}",
            get(detail),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}/timeline",
            get(timeline),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}/cancel",
            post(cancel),
        )
}

async fn submit(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace)): Path<(Uuid, Uuid)>,
    Json(input): Json<ExecutionInput>,
) -> ApiResult<Json<ExecutionRecord>> {
    Ok(Json(
        a.store
            .execution_submit(a.mutation(&headers)?, tenant, workspace, input)
            .await?,
    ))
}

async fn list(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace)): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Vec<ExecutionRecord>>> {
    Ok(Json(
        a.store
            .execution_list(a.session(&headers)?, tenant, workspace)
            .await?,
    ))
}

async fn detail(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, id)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<ExecutionRecord>> {
    Ok(Json(
        a.store
            .execution_get(a.session(&headers)?, tenant, workspace, id)
            .await?,
    ))
}

async fn cancel(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, id)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<ExecutionRecord>> {
    Ok(Json(
        a.store
            .execution_cancel(a.mutation(&headers)?, tenant, workspace, id)
            .await?,
    ))
}

async fn timeline(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, id)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<Json<Vec<ExecutionEvent>>> {
    Ok(Json(
        a.store
            .execution_timeline(a.session(&headers)?, tenant, workspace, id)
            .await?,
    ))
}
