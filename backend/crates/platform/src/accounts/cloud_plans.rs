use super::domain::Fault;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProjectCreate {
    pub request_id: Uuid,
    pub name: String,
    pub kind: String,
    pub budget_usd_minor: String,
    pub budget_threshold: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProjectUpdate {
    pub expected_version: String,
    pub name: String,
    pub budget_usd_minor: String,
    pub budget_threshold: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct EnvironmentCreate {
    pub request_id: Uuid,
    pub name: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct EnvironmentUpdate {
    pub expected_version: String,
    pub name: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ServiceCreate {
    pub request_id: Uuid,
    pub environment_id: Uuid,
    pub name: String,
    pub kind: String,
    pub provider_preference: String,
    pub region_preference: String,
    pub budget_usd_minor: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ServiceUpdate {
    pub expected_version: String,
    pub name: String,
    pub provider_preference: String,
    pub region_preference: String,
    pub budget_usd_minor: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct ProjectRecord {
    pub id: Uuid,
    pub tenant_id: Uuid,
    pub workspace_id: Uuid,
    pub name: String,
    pub kind: String,
    pub budget_usd_minor: String,
    pub budget_threshold: String,
    pub version: String,
    pub created_at: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct EnvironmentRecord {
    pub id: Uuid,
    pub project_id: Uuid,
    pub name: String,
    pub kind: String,
    pub version: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct ServiceRecord {
    pub id: Uuid,
    pub project_id: Uuid,
    pub environment_id: Uuid,
    pub name: String,
    pub kind: String,
    pub provider_preference: String,
    pub region_preference: String,
    pub budget_usd_minor: String,
    pub version: String,
    pub state: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct ProjectDetail {
    pub project: ProjectRecord,
    pub environments: Vec<EnvironmentRecord>,
    pub services: Vec<ServiceRecord>,
}

pub fn plan_name(value: &str, max: usize) -> Result<&str, Fault> {
    let value = value.trim();
    if value.is_empty() || value.chars().count() > max || value.chars().any(char::is_control) {
        return Err(Fault::Invalid);
    }
    Ok(value)
}

pub fn request_id(value: Uuid) -> Result<(), Fault> {
    if value.get_version_num() == 4 {
        Ok(())
    } else {
        Err(Fault::Invalid)
    }
}

pub fn version(value: &str) -> Result<i64, Fault> {
    let parsed: i64 = value.parse().map_err(|_| Fault::Invalid)?;
    if parsed <= 0 || parsed.to_string() != value {
        return Err(Fault::Invalid);
    }
    Ok(parsed)
}

pub fn budget(value: &str) -> Result<Option<i64>, Fault> {
    if value.is_empty() {
        return Ok(None);
    }
    let parsed = version(value)?;
    if parsed > 999_999_999 {
        return Err(Fault::Invalid);
    }
    Ok(Some(parsed))
}

pub fn project_kind(value: &str) -> Result<(), Fault> {
    if matches!(
        value,
        "empty" | "ai-application" | "web-application" | "living-model"
    ) {
        Ok(())
    } else {
        Err(Fault::Invalid)
    }
}

pub fn threshold(value: &str) -> Result<(), Fault> {
    if matches!(value, "50" | "80" | "100") {
        Ok(())
    } else {
        Err(Fault::Invalid)
    }
}

pub fn service_kind(value: &str) -> Result<(), Fault> {
    if matches!(
        value,
        "train"
            | "serve"
            | "app"
            | "database"
            | "storage"
            | "cache"
            | "monitor"
            | "server"
            | "virtual"
            | "gpu"
            | "bare-metal"
            | "volume"
            | "messaging"
            | "network"
            | "dns"
            | "load-balancer"
            | "backups"
    ) {
        Ok(())
    } else {
        Err(Fault::Invalid)
    }
}

pub fn preferences(provider: &str, region: &str) -> Result<(), Fault> {
    if matches!(
        provider,
        "recommend"
            | "hetzner"
            | "digitalocean"
            | "runpod"
            | "ovhcloud"
            | "vultr"
            | "hostinger"
            | "other"
    ) && matches!(region, "recommend" | "canada" | "united-states" | "europe")
    {
        Ok(())
    } else {
        Err(Fault::Invalid)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_planning_inputs() {
        assert_eq!(budget(""), Ok(None));
        assert_eq!(budget("12345"), Ok(Some(12345)));
        for bad in ["0", "01", "1.25", "-1", "1000000000", "1e3"] {
            assert!(budget(bad).is_err());
        }
        assert!(preferences("https://provider.invalid", "recommend").is_err());
        assert!(service_kind("arbitrary-script").is_err());
        assert!(plan_name("a\nb", 80).is_err());
        assert_eq!(plan_name("  Test  ", 80), Ok("Test"));
    }

    #[test]
    fn no_deployment_or_secret_fields() {
        let body = serde_json::json!({
            "request_id":Uuid::new_v4(),"environment_id":Uuid::new_v4(),"name":"API",
            "kind":"app","provider_preference":"recommend","region_preference":"recommend",
            "budget_usd_minor":"","deploy":true,"credentials":"secret"
        });
        assert!(serde_json::from_value::<ServiceCreate>(body).is_err());
    }
}
