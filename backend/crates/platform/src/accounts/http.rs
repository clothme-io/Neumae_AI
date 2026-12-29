use super::{domain::*, oidc::Oidc, store::Store};
mod cloud_billing;
mod cloud_blueprints;
mod cloud_catalog;
mod cloud_deployments;
mod cloud_plans;
mod cloud_pricing;
mod contributors;
mod executions;
mod lab_artifacts;
mod lab_records;
mod models;
mod proposals;
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, Query, State},
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{IntoResponse, Redirect, Response},
    routing::{delete, get, patch, post},
};
use serde::Deserialize;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

#[derive(Clone)]
pub struct Accounts {
    pub store: Store,
    pub oidc: Oidc,
    pub cache: redis::Client,
}
impl Accounts {
    async fn throttle(&self) -> Result<(), Fault> {
        let minute = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|_| Fault::Unavailable)?
            .as_secs()
            / 60;
        let key = format!("be02:login:{}:{minute}", self.oidc.audience.name());
        let mut conn = tokio::time::timeout(
            std::time::Duration::from_secs(2),
            self.cache.get_multiplexed_async_connection(),
        )
        .await
        .map_err(|_| Fault::Unavailable)?
        .map_err(|_| Fault::Unavailable)?;
        let count=tokio::time::timeout(std::time::Duration::from_secs(2),
            redis::cmd("EVAL").arg("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],120) end; return n").arg(1).arg(key).query_async::<u64>(&mut conn)
        ).await.map_err(|_|Fault::Unavailable)?.map_err(|_|Fault::Unavailable)?;
        if count > 120 {
            return Err(Fault::Unavailable);
        }
        Ok(())
    }
    fn cookie_name(&self, flow: bool) -> &'static str {
        match (self.oidc.audience, self.oidc.secure, flow) {
            (Audience::Foundation, true, true) => "__Host-neumae-foundation-flow",
            (Audience::Foundation, true, false) => "__Host-neumae-foundation-session",
            (Audience::Cloud, true, true) => "__Host-neumae-cloud-flow",
            (Audience::Cloud, true, false) => "__Host-neumae-cloud-session",
            (Audience::Foundation, false, true) => "neumae-local-foundation-flow",
            (Audience::Foundation, false, false) => "neumae-local-foundation-session",
            (Audience::Cloud, false, true) => "neumae-local-cloud-flow",
            (Audience::Cloud, false, false) => "neumae-local-cloud-session",
            (Audience::Labs, true, true) => "__Host-neumae-labs-flow",
            (Audience::Labs, true, false) => "__Host-neumae-labs-session",
            (Audience::Labs, false, true) => "neumae-local-labs-flow",
            (Audience::Labs, false, false) => "neumae-local-labs-session",
        }
    }
    fn cookie(&self, flow: bool, value: &str, age: u32) -> HeaderValue {
        HeaderValue::from_str(&format!(
            "{}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{}",
            self.cookie_name(flow),
            value,
            age,
            if self.oidc.secure { "; Secure" } else { "" }
        ))
        .expect("generated cookie")
    }
    fn session<'a>(&self, headers: &'a HeaderMap) -> Result<&'a str, Fault> {
        read_cookie(headers, self.cookie_name(false)).ok_or(Fault::Unauthenticated)
    }
    fn mutation<'a>(&self, headers: &'a HeaderMap) -> Result<&'a str, Fault> {
        if headers.get(header::ORIGIN).and_then(|v| v.to_str().ok())
            != Some(self.oidc.origin.as_str())
        {
            return Err(Fault::Forbidden);
        }
        self.session(headers)
    }
}
fn read_cookie<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    let mut matches = headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|h| h.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|v| v.trim().split_once('='))
        .filter(|(key, _)| *key == name)
        .map(|(_, v)| v);
    let first = matches.next()?;
    if matches.next().is_some() {
        None
    } else {
        Some(first)
    }
}
impl IntoResponse for Fault {
    fn into_response(self) -> Response {
        let (status, code, message) = match self {
            Self::Disabled => (
                StatusCode::SERVICE_UNAVAILABLE,
                "AUTH_DISABLED",
                "Authentication is not enabled",
            ),
            Self::Unauthenticated => (StatusCode::UNAUTHORIZED, "UNAUTHENTICATED", "Sign in again"),
            Self::Forbidden => (
                StatusCode::FORBIDDEN,
                "FORBIDDEN",
                "Access denied or stronger authentication required",
            ),
            Self::NotFound => (StatusCode::NOT_FOUND, "NOT_FOUND", "Resource not found"),
            Self::Invalid => (
                StatusCode::BAD_REQUEST,
                "INVALID_REQUEST",
                "Invalid request",
            ),
            Self::Conflict => (StatusCode::CONFLICT, "CONFLICT", "Conflicting request"),
            Self::Unavailable => (
                StatusCode::SERVICE_UNAVAILABLE,
                "UNAVAILABLE",
                "Account service unavailable",
            ),
        };
        (
            status,
            Json(serde_json::json!({"code":code,"message":message})),
        )
            .into_response()
    }
}
type ApiResult<T> = Result<T, Fault>;
pub fn router(accounts: Option<Accounts>) -> Router {
    let Some(accounts) = accounts else {
        return Router::new().route(
            "/api/v1/account/{*path}",
            axum::routing::any(|| async { Fault::Disabled }),
        );
    };
    let routes = Router::new()
        .route("/api/v1/account/auth/login", get(login))
        .route("/api/v1/account/auth/register", get(register))
        .route("/api/v1/account/auth/callback", get(callback))
        .route("/api/v1/account/auth/logout", post(logout))
        .route("/api/v1/account/me", get(me))
        .route("/api/v1/account/sessions", get(sessions))
        .route("/api/v1/account/sessions/{id}", delete(revoke))
        .route("/api/v1/account/onboarding/complete", post(complete))
        .route("/api/v1/account/tenants", post(create_organization))
        .route("/api/v1/account/tenants/{tenant}", patch(rename_tenant))
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces",
            post(create_workspace),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}",
            get(get_workspace).patch(rename_workspace),
        )
        .route("/api/v1/account/tenants/{tenant}/members", get(members))
        .route(
            "/api/v1/account/tenants/{tenant}/invitations",
            post(invite).get(invitations),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/invitations/{id}",
            delete(revoke_invite),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/members/{id}",
            patch(change_role).delete(remove_member),
        )
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}/members/{identity}",
            post(grant).delete(revoke_workspace),
        )
        .route("/api/v1/account/invitations/accept", post(accept))
        .merge(executions::routes());
    let routes = if accounts.oidc.service == crate::Service::Foundation {
        routes
            .merge(contributors::routes())
            .merge(models::routes())
            .merge(proposals::routes())
    } else {
        routes
            .merge(cloud_plans::routes())
            .merge(cloud_catalog::routes())
            .merge(cloud_pricing::routes())
            .merge(cloud_blueprints::routes())
            .merge(cloud_deployments::routes())
            .merge(cloud_billing::routes())
    };
    routes
        .layer(DefaultBodyLimit::max(16384))
        .with_state(accounts)
}
// Labs uses a separate audience with a narrow, explicit allowlist.
// Privileged release and arbitrary execution remain outside this surface.
pub fn labs_router(accounts: Option<Accounts>) -> Router {
    let Some(accounts) = accounts else {
        return router(None);
    };
    Router::new()
        .route("/api/v1/account/auth/login", get(login))
        .route("/api/v1/account/auth/register", get(register))
        .route("/api/v1/account/auth/callback", get(callback))
        .route("/api/v1/account/auth/logout", post(logout))
        .route("/api/v1/account/me", get(me))
        .route("/api/v1/account/sessions", get(sessions))
        .route("/api/v1/account/sessions/{id}", delete(revoke))
        .route("/api/v1/account/onboarding/complete", post(complete))
        .route(
            "/api/v1/account/tenants/{tenant}/workspaces/{workspace}",
            get(get_workspace),
        )
        .merge(contributors::applicant_routes())
        .merge(lab_records::routes())
        .merge(lab_artifacts::routes())
        .merge(proposals::routes())
        .merge(executions::labs_routes())
        .layer(DefaultBodyLimit::max(16384))
        .with_state(accounts)
}

async fn start(a: Accounts, signup: bool) -> ApiResult<Response> {
    a.throttle().await?;
    let (url, state) = a.oidc.begin(&a.store, signup).await?;
    let mut response = Redirect::to(&url).into_response();
    response
        .headers_mut()
        .append(header::SET_COOKIE, a.cookie(true, &state, 300));
    Ok(response)
}
async fn login(State(a): State<Accounts>) -> ApiResult<Response> {
    start(a, false).await
}
async fn register(State(a): State<Accounts>) -> ApiResult<Response> {
    start(a, true).await
}
#[derive(Deserialize)]
struct Callback {
    state: String,
    code: String,
}
async fn callback(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Query(q): Query<Callback>,
) -> ApiResult<Response> {
    if read_cookie(&headers, a.cookie_name(true)) != Some(q.state.as_str()) {
        return Err(Fault::Unauthenticated);
    }
    let token = a.oidc.finish(&a.store, &q.state, &q.code).await?;
    let target = if a.oidc.audience == Audience::Labs {
        "/workspace"
    } else {
        "/workspaces"
    };
    let mut response = Redirect::to(target).into_response();
    response
        .headers_mut()
        .append(header::SET_COOKIE, a.cookie(false, &token, 43200));
    response
        .headers_mut()
        .append(header::SET_COOKIE, a.cookie(true, "", 0));
    response.headers_mut().insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    Ok(response)
}
async fn logout(State(a): State<Accounts>, headers: HeaderMap) -> ApiResult<Response> {
    let token = a.mutation(&headers)?;
    match a.store.revoke_session(token, None).await {
        Ok(()) | Err(Fault::Unauthenticated) => {}
        Err(e) => return Err(e),
    }
    let mut res = StatusCode::NO_CONTENT.into_response();
    res.headers_mut()
        .append(header::SET_COOKIE, a.cookie(false, "", 0));
    Ok(res)
}
async fn me(State(a): State<Accounts>, headers: HeaderMap) -> ApiResult<Json<Account>> {
    Ok(Json(a.store.account(a.session(&headers)?).await?))
}
async fn sessions(State(a): State<Accounts>, headers: HeaderMap) -> ApiResult<Json<Vec<Session>>> {
    Ok(Json(a.store.sessions(a.session(&headers)?).await?))
}
async fn revoke(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<StatusCode> {
    a.store
        .revoke_session(a.mutation(&headers)?, Some(id))
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn complete(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Json(input): Json<Onboarding>,
) -> ApiResult<Json<Context>> {
    Ok(Json(a.store.complete(a.mutation(&headers)?, input).await?))
}
async fn create_organization(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Json(input): Json<CreateOrganization>,
) -> ApiResult<Json<Context>> {
    Ok(Json(
        a.store
            .create_organization(a.mutation(&headers)?, input)
            .await?,
    ))
}
async fn rename_tenant(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(tenant): Path<Uuid>,
    Json(input): Json<Rename>,
) -> ApiResult<StatusCode> {
    a.store
        .rename_tenant(a.mutation(&headers)?, tenant, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn create_workspace(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(tenant): Path<Uuid>,
    Json(input): Json<CreateWorkspace>,
) -> ApiResult<Json<Workspace>> {
    Ok(Json(
        a.store
            .create_workspace(a.mutation(&headers)?, tenant, input)
            .await?,
    ))
}
async fn get_workspace(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace)): Path<(Uuid, Uuid)>,
) -> ApiResult<Json<Workspace>> {
    Ok(Json(
        a.store
            .workspace(a.session(&headers)?, tenant, workspace)
            .await?,
    ))
}
async fn rename_workspace(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace)): Path<(Uuid, Uuid)>,
    Json(input): Json<Rename>,
) -> ApiResult<StatusCode> {
    a.store
        .rename_workspace(a.mutation(&headers)?, tenant, workspace, input)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn invitations(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(tenant): Path<Uuid>,
) -> ApiResult<Json<Vec<InvitationSummary>>> {
    Ok(Json(
        a.store.invitations(a.session(&headers)?, tenant).await?,
    ))
}
async fn remove_member(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, id)): Path<(Uuid, Uuid)>,
) -> ApiResult<StatusCode> {
    a.store
        .remove_member(a.mutation(&headers)?, tenant, id)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
async fn revoke_workspace(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, identity)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<StatusCode> {
    a.store
        .revoke_workspace(a.mutation(&headers)?, tenant, workspace, identity)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn members(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(tenant): Path<Uuid>,
) -> ApiResult<Json<Vec<Membership>>> {
    Ok(Json(a.store.members(a.session(&headers)?, tenant).await?))
}
async fn invite(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path(tenant): Path<Uuid>,
    Json(input): Json<Invite>,
) -> ApiResult<Json<Invitation>> {
    Ok(Json(
        a.store.invite(a.mutation(&headers)?, tenant, input).await?,
    ))
}
async fn revoke_invite(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, id)): Path<(Uuid, Uuid)>,
) -> ApiResult<StatusCode> {
    a.store
        .revoke_invitation(a.mutation(&headers)?, tenant, id)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Role {
    role: String,
}
async fn change_role(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, id)): Path<(Uuid, Uuid)>,
    Json(input): Json<Role>,
) -> ApiResult<StatusCode> {
    a.store
        .change_role(a.mutation(&headers)?, tenant, id, &input.role)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Code {
    code: String,
}
async fn accept(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Json(input): Json<Code>,
) -> ApiResult<Json<serde_json::Value>> {
    let id = a.store.accept(a.mutation(&headers)?, &input.code).await?;
    Ok(Json(serde_json::json!({"tenant_id":id})))
}
async fn grant(
    State(a): State<Accounts>,
    headers: HeaderMap,
    Path((tenant, workspace, identity)): Path<(Uuid, Uuid, Uuid)>,
) -> ApiResult<StatusCode> {
    a.store
        .grant_workspace(a.mutation(&headers)?, tenant, workspace, identity)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn duplicate_cookie_rejected() {
        let mut headers = HeaderMap::new();
        headers.append(
            header::COOKIE,
            HeaderValue::from_static("session=a; session=b"),
        );
        assert_eq!(read_cookie(&headers, "session"), None);
        headers.clear();
        headers.append(header::COOKIE, HeaderValue::from_static("session=a; foo=b"));
        assert_eq!(read_cookie(&headers, "session"), Some("a"));
    }
}
