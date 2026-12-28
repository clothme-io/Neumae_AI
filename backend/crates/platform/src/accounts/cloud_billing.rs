//! Non-chargeable billing rehearsal contracts. Exact amounts cross the API as strings.
use super::{cloud_plans, domain::Fault};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReserveInput {
    pub request_id: Uuid,
    pub deployment_id: Uuid,
}

impl ReserveInput {
    pub fn validate(&self) -> Result<(), Fault> {
        cloud_plans::request_id(self.request_id)
    }
}

pub fn validate_period(period: &str) -> Result<(), Fault> {
    let bytes = period.as_bytes();
    if bytes.len() != 7
        || bytes[4] != b'-'
        || !bytes[..4].iter().all(u8::is_ascii_digit)
        || !bytes[5..].iter().all(u8::is_ascii_digit)
        || &period[..4] < "2000"
        || !("01"..="12").contains(&&period[5..])
    {
        return Err(Fault::Invalid);
    }
    Ok(())
}

#[derive(Deserialize, Serialize)]
pub struct Reservation {
    pub id: Uuid,
    pub project_id: Uuid,
    pub service_id: Uuid,
    pub deployment_id: Uuid,
    pub quote_id: Uuid,
    pub period: String,
    pub provider: String,
    pub currency: String,
    pub state: String,
    pub quantity: String,
    pub hourly_provider_rate: String,
    pub markup_bps: String,
    pub reserved_usd_minor: String,
    pub max_seconds: String,
    pub used_seconds: String,
    pub supplier_usd: String,
    pub markup_usd: String,
    pub subtotal_usd: String,
    pub used_usd_minor: String,
    pub committed_usd_minor: String,
    pub reconciliation_state: String,
    pub created_at: String,
    pub closed_at: String,
    pub mode: String,
    pub chargeable: bool,
    pub spending_enabled: bool,
}

#[derive(Deserialize, Serialize)]
pub struct Receipt {
    pub id: Uuid,
    pub event_id: Uuid,
    pub through_seconds: String,
    pub delta_seconds: String,
    pub supplier_usd: String,
    pub markup_usd: String,
    pub recorded_at: String,
    pub mode: String,
    pub chargeable: bool,
}

#[derive(Deserialize, Serialize)]
pub struct Reconciliation {
    pub report_id: Uuid,
    pub expected_supplier_usd_minor: String,
    pub reported_supplier_usd_minor: String,
    pub state: String,
    pub recorded_at: String,
    pub mode: String,
    pub chargeable: bool,
}

#[derive(Deserialize, Serialize)]
pub struct Detail {
    pub reservation: Reservation,
    pub receipts: Vec<Receipt>,
    pub reconciliation: Vec<Reconciliation>,
}

#[derive(Deserialize, Serialize)]
pub struct Period {
    pub period: String,
    pub currency: String,
    pub mode: String,
    pub invoice_state: String,
    pub supplier_usd: String,
    pub markup_usd: String,
    pub subtotal_usd: String,
    pub preview_total_usd_minor: String,
    pub workspace_committed_usd_minor: String,
    pub tenant_committed_usd_minor: String,
    pub current_tenant_limit_usd_minor: String,
    pub open_reservations: String,
    pub discrepancies: String,
    pub unreported_closed: String,
    pub reservations: Vec<Reservation>,
    pub tax_status: String,
    pub chargeable: bool,
    pub spending_enabled: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_periods_only() {
        assert!(validate_period("2026-12").is_ok());
        for bad in [
            "2026-1",
            "2026-00",
            "2026-13",
            "1999-12",
            "２０２６-12",
            "2026-12/",
        ] {
            assert!(validate_period(bad).is_err());
        }
    }

    #[test]
    fn clients_cannot_supply_prices_usage_or_live_authority() {
        let body = serde_json::json!({
            "request_id": Uuid::new_v4(),
            "deployment_id": Uuid::new_v4()
        });
        assert!(
            serde_json::from_value::<ReserveInput>(body.clone())
                .unwrap()
                .validate()
                .is_ok()
        );
        for field in [
            "hourly_rate",
            "used_seconds",
            "chargeable",
            "mode",
            "tenant_id",
        ] {
            let mut input = body.clone();
            input[field] = serde_json::json!("untrusted");
            assert!(serde_json::from_value::<ReserveInput>(input).is_err());
        }
    }
}
