//! Read-only provider catalog, independent of customer execution and billing.
mod providers;

use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub use providers::refresh;

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Offer {
    pub sku: String,
    pub region: String,
    pub resource_kind: String,
    pub vcpus: String,
    pub memory: String,
    pub memory_unit: String,
    pub disk_gb: String,
    pub gpu_count: String,
    pub gpu_model: String,
    pub gpu_memory: String,
    pub gpu_memory_unit: String,
    pub currency: String,
    pub tax_basis: String,
    pub billing_unit: String,
    pub hourly: String,
    pub monthly: String,
    pub availability: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Provider {
    pub provider: String,
    pub name: String,
    pub catalog_capabilities: Vec<String>,
    pub snapshot_state: String,
    pub snapshot_id: String,
    pub observed_at: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct CatalogPage {
    pub provider: Provider,
    pub offers: Vec<Offer>,
    pub next_offset: String,
}

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct PageQuery {
    pub offset: Option<u32>,
    pub snapshot: Option<Uuid>,
}

// Never interpret binary floating point or perform price arithmetic here.
fn decimal(raw: &str) -> Result<String, &'static str> {
    let (mantissa, exponent) = match raw.split_once(['e', 'E']) {
        Some((m, e)) => (m, e.parse::<i32>().map_err(|_| "invalid decimal")?),
        None => (raw, 0),
    };
    if !(-24..=24).contains(&exponent) {
        return Err("invalid decimal");
    }
    let (whole, fraction) = mantissa.split_once('.').unwrap_or((mantissa, ""));
    if whole.is_empty()
        || whole.len() + fraction.len() > 34
        || !whole
            .bytes()
            .chain(fraction.bytes())
            .all(|b| b.is_ascii_digit())
    {
        return Err("invalid decimal");
    }
    let mut digits = format!("{whole}{fraction}");
    let mut point = whole.len() as i32 + exponent;
    if point <= 0 {
        digits = format!("{}{}", "0".repeat((1 - point) as usize), digits);
        point = 1;
    }
    if point as usize > digits.len() {
        digits.push_str(&"0".repeat(point as usize - digits.len()));
    }
    let (integer, fractional) = digits.split_at(point as usize);
    let integer = integer.trim_start_matches('0');
    let integer = if integer.is_empty() { "0" } else { integer };
    let fractional = fractional.trim_end_matches('0');
    if integer.len() > 10 || fractional.len() > 24 {
        return Err("decimal exceeds catalog precision");
    }
    if fractional.is_empty() {
        Ok(integer.into())
    } else {
        Ok(format!("{integer}.{fractional}"))
    }
}

#[cfg(test)]
mod tests {
    use super::decimal;

    #[test]
    fn exact_source_decimal() {
        assert_eq!(
            decimal("0.00743999984115362"),
            Ok("0.00743999984115362".into())
        );
        assert_eq!(decimal("1.0000"), Ok("1".into()));
        assert_eq!(decimal("1e-6"), Ok("0.000001".into()));
        assert_eq!(decimal("1.23e3"), Ok("1230".into()));
        for bad in ["-1", "NaN", "1.2.3", "1e999", "12345678901", ""] {
            assert!(decimal(bad).is_err());
        }
    }
}
