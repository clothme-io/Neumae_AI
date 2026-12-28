//! Cloud deployment rehearsals. No secret material, provider resources or spending authority.
use super::{cloud_plans, domain::Fault};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CredentialCreate {
    pub request_id: Uuid,
    pub provider: String,
}

impl CredentialCreate {
    pub fn validate(&self) -> Result<(), Fault> {
        cloud_plans::request_id(self.request_id)?;
        if matches!(
            self.provider.as_str(),
            "digitalocean" | "hetzner" | "runpod" | "ovhcloud" | "vultr" | "hostinger"
        ) {
            Ok(())
        } else {
            Err(Fault::Invalid)
        }
    }
}

#[derive(Deserialize, Serialize)]
pub struct CredentialSlot {
    pub id: Uuid,
    pub provider: String,
    pub state: String,
    pub created_at: String,
    pub secret_configured: bool,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Create {
    pub request_id: Uuid,
    pub quote_id: Uuid,
    pub mode: String,
    pub credential_slot_id: String,
}

impl Create {
    pub fn validate(&self) -> Result<Option<Uuid>, Fault> {
        cloud_plans::request_id(self.request_id)?;
        if self.mode != "rehearsal" {
            return Err(Fault::Invalid);
        }
        if self.credential_slot_id.is_empty() {
            return Ok(None);
        }
        let id = Uuid::parse_str(&self.credential_slot_id).map_err(|_| Fault::Invalid)?;
        if id.to_string() != self.credential_slot_id {
            return Err(Fault::Invalid);
        }
        Ok(Some(id))
    }
}

#[derive(Deserialize, Serialize)]
pub struct Deployment {
    pub id: Uuid,
    pub project_id: Uuid,
    pub service_id: Uuid,
    pub environment_id: Uuid,
    pub quote_id: Uuid,
    pub provider: String,
    pub credential_slot_id: String,
    pub mode: String,
    pub state: String,
    pub attempts: String,
    pub created_at: String,
    pub updated_at: String,
    pub provisioning_enabled: bool,
    pub chargeable: bool,
    pub resources_created: bool,
}

#[derive(Deserialize, Serialize)]
pub struct Event {
    pub sequence: String,
    pub code: String,
    pub happened_at: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_live_and_secret_payloads() {
        let mut body = serde_json::json!({
            "request_id": Uuid::new_v4(), "quote_id": Uuid::new_v4(),
            "mode": "rehearsal", "credential_slot_id": ""
        });
        let input: Create = serde_json::from_value(body.clone()).unwrap();
        assert_eq!(input.validate(), Ok(None));
        body["mode"] = serde_json::json!("live");
        let input: Create = serde_json::from_value(body.clone()).unwrap();
        assert_eq!(input.validate(), Err(Fault::Invalid));
        body["mode"] = serde_json::json!("rehearsal");
        body["token"] = serde_json::json!("not-accepted");
        assert!(serde_json::from_value::<Create>(body).is_err());
    }
}
