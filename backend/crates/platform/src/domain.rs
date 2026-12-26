use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Service {
    Foundation,
    Cloud,
}

impl Service {
    pub fn name(self) -> &'static str {
        match self {
            Self::Foundation => "foundation",
            Self::Cloud => "cloud",
        }
    }

    pub fn env_prefix(self) -> &'static str {
        match self {
            Self::Foundation => "NEUMAE_FOUNDATION_",
            Self::Cloud => "NEUMAE_CLOUD_",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Standalone,
    Connected,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum CheckStatus {
    Ready,
    Unavailable,
    NotConfigured,
}

#[derive(Clone, Debug, Serialize)]
pub struct ReadinessChecks {
    pub database: CheckStatus,
    pub broker: CheckStatus,
    pub cache: CheckStatus,
}

impl ReadinessChecks {
    pub fn ready(&self) -> bool {
        [self.database, self.broker, self.cache]
            .iter()
            .all(|status| *status == CheckStatus::Ready)
    }
}
