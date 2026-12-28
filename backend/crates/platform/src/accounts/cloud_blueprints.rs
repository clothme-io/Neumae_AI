//! Immutable template planning, never a deployment or charge.
use super::{cloud_plans, cloud_pricing, domain::Fault};
use crate::cloud_catalog::Offer;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use uuid::Uuid;

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ComponentSelection {
    pub component_key: String,
    pub selection: cloud_pricing::Selection,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Spec {
    pub template_key: String,
    pub template_version: String,
    pub policy_version: String,
    pub name: String,
    pub traffic: String,
    pub reliability: String,
    pub provider: String,
    pub region: String,
    pub budget_usd_minor: String,
    pub markup_bps: String,
    pub optional_components: Vec<String>,
    pub selections: Vec<ComponentSelection>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Create {
    pub request_id: Uuid,
    pub spec: Spec,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Node {
    pub id: String,
    pub name: String,
    pub description: String,
    pub layer: String,
    pub required: bool,
    pub dependencies: Vec<String>,
    pub price_basis: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct RecipeNode {
    pub id: String,
    pub name: String,
    pub description: String,
    pub layer: String,
    pub required: bool,
    pub dependencies: Vec<String>,
    pub optional_dependencies: Vec<String>,
    pub price_basis: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Template {
    pub key: String,
    pub version: String,
    pub title: String,
    pub description: String,
    pub maintenance_scope: String,
    pub nodes: Vec<RecipeNode>,
    pub policy: cloud_pricing::Policy,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Line {
    pub component_key: String,
    pub price_basis: String,
    pub offer: Offer,
    pub provider: String,
    pub snapshot_id: Uuid,
    pub observed_at: String,
    pub billing_basis: String,
    pub quantity: String,
    pub hours: String,
    pub currency: String,
    pub supplier_estimate: String,
    pub markup_estimate: String,
    pub subtotal: String,
    pub valid_until: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Estimate {
    pub status: String,
    pub currency: String,
    pub lines: Vec<Line>,
    pub unestimated_components: Vec<String>,
    pub supplier_estimate: String,
    pub markup_estimate: String,
    pub subtotal: String,
    pub budget_usd_minor: String,
    pub budget_status: String,
    pub valid_until: String,
    pub tax_status: String,
    pub other_charges_status: String,
    pub fx_status: String,
    pub capacity_confirmed: bool,
    pub complete: bool,
    pub chargeable: bool,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Preview {
    pub template: Template,
    pub preferences: Spec,
    pub nodes: Vec<Node>,
    pub selected_markup_bps: String,
    pub estimate: Estimate,
    pub capabilities_verified: bool,
    pub provisioning_enabled: bool,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Blueprint {
    pub id: Uuid,
    pub project_id: Uuid,
    pub environment_id: Uuid,
    pub created_at: String,
    pub state: String,
    pub snapshot: Preview,
}

fn key(raw: &str) -> bool {
    !raw.is_empty()
        && raw.len() <= 64
        && raw
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn number(raw: &str, min: u64, max: u64) -> bool {
    raw.parse::<u64>()
        .is_ok_and(|n| (min..=max).contains(&n) && n.to_string() == raw)
}

impl Spec {
    pub fn validate(&self) -> Result<(), Fault> {
        if !key(&self.template_key)
            || !number(&self.template_version, 1, 999_999_999)
            || !number(&self.policy_version, 1, 999_999_999_999_999_999)
            || self.name != cloud_plans::plan_name(&self.name, 80)?
            || !matches!(self.traffic.as_str(), "development" | "steady" | "growing")
            || !matches!(
                self.reliability.as_str(),
                "standard" | "high-availability" | "disaster-recovery"
            )
            || !matches!(
                self.provider.as_str(),
                "recommend"
                    | "digitalocean"
                    | "hetzner"
                    | "runpod"
                    | "ovhcloud"
                    | "vultr"
                    | "hostinger"
                    | "other"
            )
            || !matches!(
                self.region.as_str(),
                "recommend" | "canada" | "united-states" | "europe"
            )
            || (!self.budget_usd_minor.is_empty()
                && !number(&self.budget_usd_minor, 1, 999_999_999))
            || (!self.markup_bps.is_empty() && !number(&self.markup_bps, 1000, 100_000))
            || self.optional_components.len() > 16
            || self.selections.len() > 8
        {
            return Err(Fault::Invalid);
        }
        let mut seen = HashSet::new();
        for component in &self.optional_components {
            if !key(component) || !seen.insert(component) {
                return Err(Fault::Invalid);
            }
        }
        seen.clear();
        for choice in &self.selections {
            if !key(&choice.component_key)
                || !seen.insert(&choice.component_key)
                || choice.selection.resource_kind != "cpu"
                || !choice.selection.markup_bps.is_empty()
            {
                return Err(Fault::Invalid);
            }
            choice.selection.validate()?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn spec() -> Spec {
        Spec {
            template_key: "full-backend".into(),
            template_version: "1".into(),
            policy_version: "1".into(),
            name: "Test stack".into(),
            traffic: "development".into(),
            reliability: "standard".into(),
            provider: "recommend".into(),
            region: "recommend".into(),
            budget_usd_minor: "10000".into(),
            markup_bps: "2000".into(),
            optional_components: vec!["queue".into(), "worker".into()],
            selections: vec![],
        }
    }

    #[test]
    fn bounded_canonical_preferences() {
        let mut s = spec();
        assert!(s.validate().is_ok());
        s.optional_components.push("queue".into());
        assert!(s.validate().is_err());
        s.optional_components.pop();
        s.markup_bps = "999".into();
        assert!(s.validate().is_err());
        s.markup_bps = "1000".into();
        s.template_version = "01".into();
        assert!(s.validate().is_err());
    }

    #[test]
    fn client_prices_and_per_component_markup_are_not_allowed() {
        let mut s = spec();
        s.selections.push(ComponentSelection {
            component_key: "compute".into(),
            selection: cloud_pricing::Selection {
                provider: "digitalocean".into(),
                snapshot_id: Uuid::new_v4(),
                sku: "fixture".into(),
                region: "tor1".into(),
                resource_kind: "cpu".into(),
                quantity: "1".into(),
                billing_basis: "monthly".into(),
                hours: "".into(),
                markup_bps: "1000".into(),
            },
        });
        assert!(s.validate().is_err());
        s.selections[0].selection.markup_bps.clear();
        assert!(s.validate().is_ok());
        let mut payload = serde_json::to_value(s).unwrap();
        payload["supplier_estimate"] = serde_json::json!("0");
        assert!(serde_json::from_value::<Spec>(payload).is_err());
    }
}
