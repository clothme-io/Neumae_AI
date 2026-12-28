//! Tenant planning quotes; no invoice, payment, provider credential or deployment command.
use super::domain::Fault;
use crate::cloud_catalog::Offer;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Selection {
    pub provider: String,
    pub snapshot_id: Uuid,
    pub sku: String,
    pub region: String,
    pub resource_kind: String,
    pub quantity: String,
    pub billing_basis: String,
    pub hours: String,
    pub markup_bps: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CompareInput {
    pub selections: Vec<Selection>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct QuoteInput {
    pub request_id: Uuid,
    pub selection: Selection,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BudgetInput {
    pub expected_version: String,
    pub monthly_usd_minor: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Policy {
    pub key: String,
    pub scope: String,
    pub minimum_bps: String,
    pub default_bps: String,
    pub maximum_bps: String,
    pub version: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Estimate {
    pub offer: Offer,
    pub provider: String,
    pub snapshot_id: Uuid,
    pub observed_at: String,
    pub policy: Policy,
    pub markup_bps: String,
    pub quantity: String,
    pub billing_basis: String,
    pub hours: String,
    pub currency: String,
    pub tax_basis: String,
    pub supplier_estimate: String,
    pub markup_estimate: String,
    pub subtotal: String,
    pub hourly_subtotal: String,
    pub monthly_rate_subtotal: String,
    pub tax_status: String,
    pub fx_status: String,
    pub other_charges_status: String,
    pub capacity_confirmed: bool,
    pub chargeable: bool,
    pub valid_until: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Quote {
    pub id: Uuid,
    pub project_id: Uuid,
    pub service_id: Uuid,
    pub state: String,
    pub estimate: Estimate,
    pub budget_usd_minor: String,
    pub budget_status: String,
    pub created_at: String,
    pub expires_at: String,
    pub accepted_at: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Budget {
    pub monthly_usd_minor: String,
    pub version: String,
    pub accepted_estimate_usd_minor: String,
    pub updated_at: String,
    pub spending_enabled: bool,
}

fn integer(raw: &str, min: i64, max: i64) -> Result<i64, Fault> {
    let n = raw.parse::<i64>().map_err(|_| Fault::Invalid)?;
    if n < min || n > max || raw != n.to_string() {
        return Err(Fault::Invalid);
    }
    Ok(n)
}

fn identifier(raw: &str, allow_empty: bool) -> bool {
    (allow_empty || !raw.is_empty())
        && raw.len() <= 96
        && raw
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
}

impl Selection {
    pub fn validate(&self) -> Result<(), Fault> {
        if !identifier(&self.provider, false)
            || !identifier(&self.sku, false)
            || !identifier(&self.region, true)
            || !matches!(self.resource_kind.as_str(), "cpu" | "gpu" | "storage")
        {
            return Err(Fault::Invalid);
        }
        integer(&self.quantity, 1, 10_000)?;
        match self.billing_basis.as_str() {
            "hourly" if self.resource_kind != "storage" => {
                integer(&self.hours, 1, 744)?;
            }
            "monthly" if self.hours.is_empty() => {}
            _ => return Err(Fault::Invalid),
        }
        if !self.markup_bps.is_empty() {
            integer(&self.markup_bps, 1000, 100_000)?;
        }
        Ok(())
    }
}

impl CompareInput {
    pub fn validate(&self) -> Result<(), Fault> {
        if !(1..=8).contains(&self.selections.len()) {
            return Err(Fault::Invalid);
        }
        for selection in &self.selections {
            selection.validate()?;
        }
        Ok(())
    }
}

impl BudgetInput {
    pub fn validate(&self) -> Result<(i64, i64), Fault> {
        Ok((
            integer(&self.expected_version, 0, i64::MAX)?,
            integer(&self.monthly_usd_minor, 1, 999_999_999_999)?,
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> Selection {
        Selection {
            provider: "digitalocean".into(),
            snapshot_id: Uuid::new_v4(),
            sku: "fixture".into(),
            region: "tor1".into(),
            resource_kind: "cpu".into(),
            quantity: "2".into(),
            billing_basis: "hourly".into(),
            hours: "720".into(),
            markup_bps: "1000".into(),
        }
    }

    #[test]
    fn selections_require_canonical_bounded_inputs() {
        let mut s = fixture();
        assert!(s.validate().is_ok());
        s.markup_bps = "999".into();
        assert!(s.validate().is_err());
        s.markup_bps = "1000".into();
        s.quantity = "02".into();
        assert!(s.validate().is_err());
        s.quantity = "2".into();
        s.hours = "745".into();
        assert!(s.validate().is_err());
        s.hours = "720".into();
        s.resource_kind = "storage".into();
        assert!(s.validate().is_err());
        s.billing_basis = "monthly".into();
        s.hours.clear();
        assert!(s.validate().is_ok());
        s.sku = "bad/sku".into();
        assert!(s.validate().is_err());
    }

    #[test]
    fn client_cannot_supply_a_price_or_spending_authority() {
        let mut json = serde_json::to_value(fixture()).unwrap();
        assert!(serde_json::from_value::<Selection>(json.clone()).is_ok());
        json["supplier_estimate"] = serde_json::json!("0");
        assert!(serde_json::from_value::<Selection>(json).is_err());
        assert!(CompareInput { selections: vec![] }.validate().is_err());
        assert!(
            BudgetInput {
                expected_version: "0".into(),
                monthly_usd_minor: "100.00".into()
            }
            .validate()
            .is_err()
        );
    }
}
