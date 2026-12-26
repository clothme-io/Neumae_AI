use crate::domain::{Mode, Service};
use std::{
    env,
    net::{IpAddr, SocketAddr},
    time::Duration,
};
use url::Url;

// Deliberately not Debug: connection settings may contain credentials.
pub struct Connections {
    pub database: String,
    pub broker: String,
    pub cache: String,
}

pub struct Config {
    pub mode: Mode,
    pub address: SocketAddr,
    pub timeout: Duration,
    pub connections: Option<Connections>,
}

type ConfigError = String;

fn parse_url(value: String, key: &str, schemes: &[&str]) -> Result<String, ConfigError> {
    let parsed = Url::parse(&value).map_err(|_| format!("invalid {key}"))?;
    if !schemes.contains(&parsed.scheme()) || parsed.host_str().is_none() {
        return Err(format!("invalid {key} scheme or host"));
    }
    Ok(value)
}

fn required(get: &impl Fn(&str) -> Option<String>, key: &str) -> Result<String, ConfigError> {
    get(key)
        .filter(|value| !value.trim().is_empty())
        .ok_or_else(|| format!("missing {key}"))
}

fn service_url(
    service: Service,
    get: &impl Fn(&str) -> Option<String>,
    suffix: &str,
    schemes: &[&str],
) -> Result<String, ConfigError> {
    let key = format!("{}{suffix}", service.env_prefix());
    parse_url(required(get, &key)?, &key, schemes)
}

impl Config {
    pub fn from_env(service: Service) -> Result<Self, ConfigError> {
        Self::from_lookup(service, |name| env::var(name).ok())
    }

    pub fn from_lookup(
        service: Service,
        get: impl Fn(&str) -> Option<String>,
    ) -> Result<Self, ConfigError> {
        let mode = match required(&get, "NEUMAE_RUNTIME_MODE")?.as_str() {
            "connected" => Mode::Connected,
            "standalone" => Mode::Standalone,
            _ => return Err("NEUMAE_RUNTIME_MODE must be connected or standalone".into()),
        };
        let port = get("PORT")
            .unwrap_or_else(|| "8080".into())
            .parse::<u16>()
            .ok()
            .filter(|n| *n > 0)
            .ok_or("invalid PORT")?;
        let host = get("HOST")
            .unwrap_or_else(|| "0.0.0.0".into())
            .parse::<IpAddr>()
            .map_err(|_| "invalid HOST")?;
        let timeout = get("NEUMAE_READINESS_TIMEOUT_MS")
            .unwrap_or_else(|| "2000".into())
            .parse::<u64>()
            .ok()
            .filter(|n| (100..=10000).contains(n))
            .ok_or("NEUMAE_READINESS_TIMEOUT_MS must be between 100 and 10000")?;
        let connections = if mode == Mode::Connected {
            Some(Connections {
                database: service_url(service, &get, "DATABASE_URL", &["postgres", "postgresql"])?,
                broker: service_url(service, &get, "AMQP_URL", &["amqp", "amqps"])?,
                cache: service_url(service, &get, "CACHE_URL", &["redis", "rediss"])?,
            })
        } else {
            None
        };
        Ok(Self {
            mode,
            address: SocketAddr::new(host, port),
            timeout: Duration::from_millis(timeout),
            connections,
        })
    }
}

pub fn migration_url(service: Service) -> Result<String, ConfigError> {
    service_url(
        service,
        &|key| env::var(key).ok(),
        "MIGRATION_DATABASE_URL",
        &["postgres", "postgresql"],
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fails_closed_and_does_not_borrow_other_surface_credentials() {
        assert!(Config::from_lookup(Service::Foundation, |_| None).is_err());
        let err = Config::from_lookup(Service::Foundation, |key| match key {
            "NEUMAE_RUNTIME_MODE" => Some("connected".into()),
            "NEUMAE_CLOUD_DATABASE_URL" => Some("postgres://invalid.example/cloud".into()),
            _ => None,
        })
        .err()
        .unwrap();
        assert_eq!(err, "missing NEUMAE_FOUNDATION_DATABASE_URL");
    }
    #[test]
    fn standalone_is_explicit_and_rejects_invalid_ports() {
        let lookup = |key: &str| (key == "NEUMAE_RUNTIME_MODE").then(|| "standalone".into());
        let config = Config::from_lookup(Service::Cloud, lookup).unwrap();
        assert!(config.connections.is_none());
        assert_eq!(config.mode, Mode::Standalone);
        assert!(
            Config::from_lookup(Service::Cloud, |key| if key == "PORT" {
                Some("0".into())
            } else {
                lookup(key)
            })
            .is_err()
        );
    }
    #[test]
    fn url_errors_do_not_disclose_secret() {
        let error = parse_url(
            "http://invalid.example/private-marker".into(),
            "DATABASE_URL",
            &["postgres"],
        )
        .unwrap_err();
        assert!(!error.contains("private-marker"));
    }
}
