use crate::{
    application::Readiness,
    domain::{Mode, ReadinessChecks, Service},
};
use axum::{
    Json, Router,
    extract::{Request, State},
    http::{HeaderValue, StatusCode, header::CACHE_CONTROL},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::get,
};
use serde::Serialize;
use std::time::Instant;
use uuid::Uuid;

const OPENAPI: &str = include_str!("../../../../packages/contracts/openapi/v1/platform.json");

#[derive(Clone)]
pub struct AppState {
    pub service: Service,
    pub mode: Mode,
    pub readiness: Readiness,
}

#[derive(Serialize)]
struct Liveness {
    service: Service,
    status: &'static str,
}

#[derive(Serialize)]
struct ReadyResponse {
    service: Service,
    mode: Mode,
    status: &'static str,
    checks: ReadinessChecks,
}

#[derive(Clone)]
struct RequestId(String);

#[derive(Serialize)]
struct ApiError {
    code: &'static str,
    message: &'static str,
    request_id: String,
}

pub fn router_with_accounts(
    state: AppState,
    accounts: Option<crate::accounts::Accounts>,
    labs: Option<crate::accounts::Accounts>,
) -> Router {
    let service = state.service;
    let router = Router::new()
        .route("/health/live", get(live))
        .route("/health/ready", get(ready))
        .route("/api/v1/openapi.json", get(openapi))
        .route("/api/v1/runtime/profiles", get(runtime_profiles))
        .fallback(not_found)
        .method_not_allowed_fallback(method_not_allowed)
        .with_state(state)
        .merge(crate::accounts::router(accounts));
    let router = if service == Service::Foundation {
        router.nest("/labs", crate::accounts::labs_router(labs))
    } else {
        router
    };
    router.layer(middleware::from_fn(request_context))
}

async fn request_context(mut request: Request, next: Next) -> Response {
    // Ignore caller-supplied IDs; generate a bounded server-owned ID.
    let id = Uuid::new_v4().to_string();
    request.extensions_mut().insert(RequestId(id.clone()));
    let start = Instant::now();
    let mut response = next.run(request).await;
    response.headers_mut().insert(
        "x-request-id",
        HeaderValue::from_str(&id).expect("UUID is a valid header"),
    );
    response
        .headers_mut()
        .insert(CACHE_CONTROL, HeaderValue::from_static("no-store"));
    tracing::info!(request_id = %id, status = response.status().as_u16(), duration_ms = start.elapsed().as_millis() as u64, "request completed");
    response
}

async fn live(State(state): State<AppState>) -> Json<Liveness> {
    Json(Liveness {
        service: state.service,
        status: "alive",
    })
}

async fn ready(State(state): State<AppState>) -> (StatusCode, Json<ReadyResponse>) {
    let checks = state.readiness.check().await;
    let (code, status) = if checks.ready() {
        (StatusCode::OK, "ready")
    } else {
        (StatusCode::SERVICE_UNAVAILABLE, "not_ready")
    };
    (
        code,
        Json(ReadyResponse {
            service: state.service,
            mode: state.mode,
            status,
            checks,
        }),
    )
}

async fn runtime_profiles() -> Json<Vec<crate::runtime::Profile>> {
    Json(crate::runtime::profiles())
}

async fn openapi() -> impl IntoResponse {
    ([("content-type", "application/json")], OPENAPI)
}

fn error(
    status: StatusCode,
    code: &'static str,
    message: &'static str,
    id: RequestId,
) -> (StatusCode, Json<ApiError>) {
    (
        status,
        Json(ApiError {
            code,
            message,
            request_id: id.0,
        }),
    )
}

async fn not_found(axum::Extension(id): axum::Extension<RequestId>) -> impl IntoResponse {
    error(StatusCode::NOT_FOUND, "NOT_FOUND", "Route not found", id)
}

async fn method_not_allowed(axum::Extension(id): axum::Extension<RequestId>) -> impl IntoResponse {
    error(
        StatusCode::METHOD_NOT_ALLOWED,
        "METHOD_NOT_ALLOWED",
        "Method not allowed",
        id,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::{Probe, ProbeResult};
    use axum::body::{Body, to_bytes};
    use std::{sync::Arc, time::Duration};
    use tower::ServiceExt;

    struct Fake {
        database: bool,
        slow_cache: bool,
    }
    impl Probe for Fake {
        fn database(&self) -> ProbeResult<'_> {
            Box::pin(async { self.database })
        }
        fn broker(&self) -> ProbeResult<'_> {
            Box::pin(async { true })
        }
        fn cache(&self) -> ProbeResult<'_> {
            Box::pin(async {
                if self.slow_cache {
                    tokio::time::sleep(Duration::from_secs(1)).await;
                }
                true
            })
        }
    }

    async fn request(
        probe: Option<Arc<dyn Probe>>,
        method: &str,
        path: &str,
    ) -> (StatusCode, serde_json::Value, String) {
        let mode = if probe.is_some() {
            Mode::Connected
        } else {
            Mode::Standalone
        };
        let app = router_with_accounts(
            AppState {
                service: Service::Cloud,
                mode,
                readiness: Readiness {
                    probe,
                    timeout: Duration::from_millis(10),
                },
            },
            None,
            None,
        );
        let response = app
            .oneshot(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header("x-request-id", "untrusted")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        let status = response.status();
        let id = response.headers()["x-request-id"]
            .to_str()
            .unwrap()
            .to_owned();
        assert_ne!(id, "untrusted");
        assert_eq!(response.headers()[CACHE_CONTROL], "no-store");
        // The versioned contract grows as new backend slices are added. Keep a bounded
        // test reader without changing any production request-body limits.
        let limit = if path == "/api/v1/openapi.json" {
            512_000
        } else {
            256_000
        };
        let bytes = to_bytes(response.into_body(), limit).await.unwrap();
        let body = serde_json::from_slice(&bytes).unwrap();
        (status, body, id)
    }

    #[tokio::test]
    async fn labs_account_is_disabled_until_configured_and_not_on_cloud() {
        let (status, _, _) = request(None, "GET", "/labs/api/v1/account/me").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        let app = router_with_accounts(
            AppState {
                service: Service::Foundation,
                mode: Mode::Standalone,
                readiness: Readiness {
                    probe: None,
                    timeout: Duration::from_millis(10),
                },
            },
            None,
            None,
        );
        let response = app
            .oneshot(
                Request::builder()
                    .uri("/labs/api/v1/account/me")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
    }

    #[tokio::test]
    async fn standalone_is_live_but_never_ready() {
        let (status, body, _) = request(None, "GET", "/health/live").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            body,
            serde_json::json!({"service":"cloud","status":"alive"})
        );
        let (status, body, _) = request(None, "GET", "/health/ready").await;
        assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
        assert_eq!(body["checks"]["database"], "not_configured");
    }

    #[tokio::test]
    async fn connected_requires_all_dependencies() {
        let (status, body, _) = request(
            Some(Arc::new(Fake {
                database: true,
                slow_cache: false,
            })),
            "GET",
            "/health/ready",
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["status"], "ready");
        let (status, body, _) = request(
            Some(Arc::new(Fake {
                database: false,
                slow_cache: true,
            })),
            "GET",
            "/health/ready",
        )
        .await;
        assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
        assert_eq!(body["checks"]["database"], "unavailable");
        assert_eq!(body["checks"]["cache"], "unavailable");
        assert_eq!(body["checks"]["broker"], "ready");
    }

    #[tokio::test]
    async fn runtime_catalog_is_read_only_and_never_advertises_execution() {
        let (status, body, _) = request(None, "GET", "/api/v1/runtime/profiles").await;
        assert_eq!(status, StatusCode::OK);
        let profiles = body.as_array().unwrap();
        assert_eq!(profiles.len(), 5);
        assert!(profiles.iter().all(|p| p["execution_enabled"] == false));
        let (status, _, _) = request(None, "POST", "/api/v1/runtime/profiles").await;
        assert_eq!(status, StatusCode::METHOD_NOT_ALLOWED);
        let (status, _, _) = request(None, "POST", "/api/v1/runtime/executions").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn errors_and_contract_are_versioned() {
        let (status, body, id) = request(None, "GET", "/missing").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body["request_id"], id);
        let (status, body, _) = request(None, "POST", "/health/live").await;
        assert_eq!(status, StatusCode::METHOD_NOT_ALLOWED);
        assert_eq!(body["code"], "METHOD_NOT_ALLOWED");
        let (status, body, _) = request(None, "GET", "/api/v1/openapi.json").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["openapi"], "3.1.0");
        assert!(body["paths"]["/health/ready"]["get"]["responses"]["503"].is_object());
        assert!(
            body["paths"]["/api/v1/account/models/registry"]["get"]["responses"]["200"].is_object()
        );
    }
}
