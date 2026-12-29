mod accounts;
mod application;
mod cloud_catalog;
mod cloud_deployment;
mod config;
mod domain;
mod http;
mod infrastructure;
mod runtime;
mod runtime_dispatch;
mod runtime_worker;

use application::{Probe, Readiness};
use config::Config;
pub use domain::Service;
use http::AppState;
use infrastructure::Infrastructure;
use std::{process::ExitCode, sync::Arc};
use tracing_subscriber::EnvFilter;

pub async fn run(service: Service) -> ExitCode {
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("info,sqlx=warn,lapin=warn")),
        )
        .init();
    match start(service).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            tracing::error!(service = service.name(), %message, "service stopped");
            ExitCode::FAILURE
        }
    }
}

async fn start(service: Service) -> Result<(), String> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args == ["--migrate"] {
        infrastructure::migrate(service, &config::migration_url(service)?).await?;
        tracing::info!(service = service.name(), "migrations completed");
        return Ok(());
    }
    if args == ["--dispatch-runtime-once"] {
        return runtime_dispatch::once(service).await;
    }
    if args == ["--work-runtime-fixtures"] {
        return runtime_worker::run(service).await;
    }
    if args == ["--refresh-cloud-catalog"] {
        return cloud_catalog::refresh(service).await;
    }
    if args == ["--dispatch-cloud-deployment-once"] {
        return cloud_deployment::dispatch_once(service).await;
    }
    if args == ["--work-cloud-deployment-once"] {
        return cloud_deployment::work_once(service).await;
    }
    if !args.is_empty() {
        return Err(
            "unsupported command: expected no arguments, --migrate, --dispatch-runtime-once, --work-runtime-fixtures, --refresh-cloud-catalog, --dispatch-cloud-deployment-once or --work-cloud-deployment-once"
                .into(),
        );
    }
    let config = Config::from_env(service)?;
    let oidc = accounts::Oidc::from_env(service)?;
    let labs_oidc = if service == Service::Foundation {
        accounts::Oidc::labs_from_env(oidc.as_ref())?
    } else {
        None
    };
    let artifacts = accounts::artifacts::configured(service)?;
    let mut account_runtime = None;
    let mut labs_runtime = None;
    let probe: Option<Arc<dyn Probe>> = if let Some(connection) = config.connections {
        let adapter = Infrastructure::new(service, connection, config.timeout)?;
        if let Some(oidc) = oidc.clone() {
            account_runtime = Some(accounts::Accounts {
                store: accounts::Store::new(adapter.database.clone(), service)
                    .with_artifacts(artifacts),
                oidc,
                cache: adapter.cache.clone(),
            });
        }
        if let Some(oidc) = labs_oidc {
            labs_runtime = Some(accounts::Accounts {
                store: accounts::Store::for_labs(adapter.database.clone())
                    .await?
                    .with_artifacts(accounts::artifacts::configured_labs()?),
                oidc,
                cache: adapter.cache.clone(),
            });
        }
        Some(Arc::new(adapter) as Arc<dyn Probe>)
    } else {
        None
    };
    if oidc.is_some() && account_runtime.is_none() {
        return Err("authentication requires connected infrastructure".into());
    }
    let state = AppState {
        service,
        mode: config.mode,
        readiness: Readiness {
            probe,
            timeout: config.timeout,
        },
    };
    let listener = tokio::net::TcpListener::bind(config.address)
        .await
        .map_err(|_| "listen failed")?;
    tracing::info!(service = service.name(), mode = ?config.mode, address = %config.address, "listening");
    axum::serve(
        listener,
        http::router_with_accounts(state, account_runtime, labs_runtime),
    )
    .with_graceful_shutdown(shutdown())
    .await
    .map_err(|_| "HTTP server failed".into())
}

async fn shutdown() {
    #[cfg(unix)]
    {
        let mut terminate =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
                .expect("SIGTERM handler");
        tokio::select! {
            _ = tokio::signal::ctrl_c() => {},
            _ = terminate.recv() => {},
        }
    }
    #[cfg(not(unix))]
    let _ = tokio::signal::ctrl_c().await;
}
