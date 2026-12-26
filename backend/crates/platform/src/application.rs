use crate::domain::{CheckStatus, ReadinessChecks};
use std::{future::Future, pin::Pin, sync::Arc, time::Duration};

pub type ProbeResult<'a> = Pin<Box<dyn Future<Output = bool> + Send + 'a>>;

/// The readiness use case only depends on this port, not SQLx or Axum.
pub trait Probe: Send + Sync {
    fn database(&self) -> ProbeResult<'_>;
    fn broker(&self) -> ProbeResult<'_>;
    fn cache(&self) -> ProbeResult<'_>;
}

#[derive(Clone)]
pub struct Readiness {
    pub probe: Option<Arc<dyn Probe>>,
    pub timeout: Duration,
}

async fn bounded(probe: ProbeResult<'_>, timeout: Duration) -> CheckStatus {
    match tokio::time::timeout(timeout, probe).await {
        Ok(true) => CheckStatus::Ready,
        _ => CheckStatus::Unavailable,
    }
}

impl Readiness {
    pub async fn check(&self) -> ReadinessChecks {
        if let Some(probe) = &self.probe {
            let (database, broker, cache) = tokio::join!(
                bounded(probe.database(), self.timeout),
                bounded(probe.broker(), self.timeout),
                bounded(probe.cache(), self.timeout),
            );
            ReadinessChecks {
                database,
                broker,
                cache,
            }
        } else {
            ReadinessChecks {
                database: CheckStatus::NotConfigured,
                broker: CheckStatus::NotConfigured,
                cache: CheckStatus::NotConfigured,
            }
        }
    }
}
