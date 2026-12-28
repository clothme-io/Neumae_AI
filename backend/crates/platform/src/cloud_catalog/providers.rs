use super::{Offer, decimal};
use crate::Service;
use reqwest::Client;
use serde_json::Value;
use sqlx::postgres::PgPoolOptions;
use std::{collections::BTreeSet, time::Duration};

type Result<T> = std::result::Result<T, &'static str>;
const LIMIT: usize = 10_000;
const PAGE_LIMIT: u32 = 100;
const MAX_BODY: usize = 4 * 1024 * 1024;

fn array<'a>(v: &'a Value, key: &str) -> Result<&'a [Value]> {
    v[key]
        .as_array()
        .map(Vec::as_slice)
        .ok_or("invalid provider catalog")
}
fn id(v: &Value) -> Result<String> {
    let s = v.as_str().ok_or("invalid provider identifier")?;
    if s.is_empty()
        || s.len() > 96
        || !s
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
    {
        return Err("invalid provider identifier");
    }
    Ok(s.into())
}
fn amount(v: &Value) -> Result<String> {
    if let Some(s) = v.as_str() {
        decimal(s)
    } else if let Some(n) = v.as_number() {
        decimal(&n.to_string())
    } else {
        Err("invalid provider amount")
    }
}
fn integer(v: &Value) -> Result<String> {
    v.as_u64()
        .filter(|n| *n <= 1_000_000_000)
        .map(|n| n.to_string())
        .ok_or("invalid provider capacity")
}
fn currency(v: &Value) -> Result<String> {
    let s = v.as_str().ok_or("missing provider currency")?;
    if s.len() != 3 || !s.bytes().all(|b| b.is_ascii_uppercase()) {
        return Err("invalid provider currency");
    }
    Ok(s.into())
}
fn blank(sku: String, region: String, currency: String, tax_basis: &str) -> Offer {
    Offer {
        sku,
        region,
        currency,
        tax_basis: tax_basis.into(),
        resource_kind: "cpu".into(),
        billing_unit: "instance".into(),
        availability: "unknown".into(),
        vcpus: String::new(),
        memory: String::new(),
        memory_unit: String::new(),
        disk_gb: String::new(),
        gpu_count: String::new(),
        gpu_model: String::new(),
        gpu_memory: String::new(),
        gpu_memory_unit: String::new(),
        hourly: String::new(),
        monthly: String::new(),
    }
}

fn digitalocean(sizes: &[Value]) -> Result<Vec<Offer>> {
    let mut out = Vec::new();
    for s in sizes {
        let sku = id(&s["slug"])?;
        let available = s["available"]
            .as_bool()
            .ok_or("invalid size availability")?;
        let mut offer = blank(sku, String::new(), "USD".into(), "provider-unspecified");
        offer.vcpus = integer(&s["vcpus"])?;
        offer.memory = integer(&s["memory"])?;
        offer.memory_unit = "mb".into();
        offer.disk_gb = integer(&s["disk"])?;
        offer.hourly = amount(&s["price_hourly"])?;
        offer.monthly = amount(&s["price_monthly"])?;
        offer.availability = if available { "listed" } else { "unavailable" }.into();
        if !s["gpu_info"].is_null() {
            let gpu = &s["gpu_info"];
            if !gpu.is_object() {
                return Err("invalid GPU specification");
            }
            offer.resource_kind = "gpu".into();
            if !gpu["count"].is_null() {
                offer.gpu_count = integer(&gpu["count"])?;
            }
            if !gpu["model"].is_null() {
                offer.gpu_model = id(&gpu["model"])?;
            }
            if !gpu["vram"].is_null() {
                offer.gpu_memory = integer(&gpu["vram"]["amount"])?;
                offer.gpu_memory_unit = id(&gpu["vram"]["unit"])?;
            }
        }
        for region in array(s, "regions")? {
            let mut record = offer.clone();
            record.region = id(region)?;
            out.push(record);
            if out.len() > LIMIT {
                return Err("catalog exceeds capacity");
            }
        }
    }
    validate(out)
}

fn hetzner(types: &[Value], prices: &Value) -> Result<Vec<Offer>> {
    let currency = currency(&prices["currency"])?;
    if types.is_empty() {
        return Err("empty server type catalog");
    }
    let mut out = Vec::new();
    for s in types {
        let sku = id(&s["name"])?;
        let locations = array(s, "locations")?;
        for p in array(s, "prices")? {
            let region = id(&p["location"])?;
            let location = locations
                .iter()
                .find(|l| l["name"].as_str() == Some(region.as_str()));
            // No inventory claims: a price and non-deprecated location only establish listing.
            let availability = match location {
                Some(l) if l.get("deprecation").is_some() => {
                    if l["deprecation"].is_null() {
                        "listed"
                    } else {
                        "unavailable"
                    }
                }
                _ => "unknown",
            };
            let mut offer = blank(sku.clone(), region, currency.clone(), "net");
            offer.vcpus = integer(&s["cores"])?;
            offer.memory = amount(&s["memory"])?;
            offer.memory_unit = "gb".into();
            offer.disk_gb = integer(&s["disk"])?;
            offer.hourly = amount(&p["price_hourly"]["net"])?;
            offer.monthly = amount(&p["price_monthly"]["net"])?;
            offer.availability = availability.into();
            out.push(offer);
            if out.len() > LIMIT {
                return Err("catalog exceeds capacity");
            }
        }
    }
    // The pricing endpoint exposes a volume unit rate but not regional stock.
    let mut volume = blank("volume".into(), String::new(), currency, "net");
    volume.resource_kind = "storage".into();
    volume.billing_unit = "gb".into();
    volume.monthly = amount(&prices["volume"]["price_per_gb_month"]["net"])?;
    out.push(volume);
    validate(out)
}
fn validate(mut offers: Vec<Offer>) -> Result<Vec<Offer>> {
    if offers.is_empty() || offers.len() > LIMIT {
        return Err("empty or oversized provider catalog");
    }
    let mut keys = BTreeSet::new();
    for o in &offers {
        if !keys.insert((&o.resource_kind, &o.sku, &o.region)) {
            return Err("duplicate provider offer");
        }
    }
    drop(keys);
    offers.sort_by(|a, b| {
        (&a.resource_kind, &a.sku, &a.region).cmp(&(&b.resource_kind, &b.sku, &b.region))
    });
    Ok(offers)
}

async fn get(client: &Client, token: &str, url: &str, page: Option<u32>) -> Result<Value> {
    let mut request = client.get(url).bearer_auth(token);
    if let Some(page) = page {
        request = request.query(&[("page", page), ("per_page", PAGE_LIMIT)]);
    }
    let mut response = request
        .send()
        .await
        .map_err(|_| "provider request failed")?;
    if !response.status().is_success() {
        return Err("provider catalog returned non-success status");
    }
    let mut body = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|_| "provider response failed")?
    {
        if body.len() + chunk.len() > MAX_BODY {
            return Err("provider response exceeds size limit");
        }
        body.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&body).map_err(|_| "invalid provider response")
}
async fn pages(
    client: &Client,
    token: &str,
    url: &str,
    field: &str,
    do_api: bool,
) -> Result<Vec<Value>> {
    let mut entries = Vec::new();
    for page in 1..=100 {
        let payload = get(client, token, url, Some(page)).await?;
        let list = array(&payload, field)?;
        if list.len() > PAGE_LIMIT as usize || entries.len() + list.len() > LIMIT {
            return Err("provider pagination limit exceeded");
        }
        entries.extend(list.iter().cloned());
        if do_api {
            let total = payload["meta"]["total"]
                .as_u64()
                .ok_or("missing provider pagination total")?;
            if total > LIMIT as u64 || entries.len() as u64 > total {
                return Err("invalid provider pagination total");
            }
            if entries.len() as u64 == total {
                return Ok(entries);
            }
            if list.is_empty() || payload["links"]["pages"]["next"].as_str().is_none() {
                return Err("incomplete provider catalog");
            }
        } else {
            let pagination = &payload["meta"]["pagination"];
            if pagination["page"].as_u64() != Some(u64::from(page)) {
                return Err("invalid provider pagination");
            }
            let total = pagination["total_entries"]
                .as_u64()
                .ok_or("missing provider pagination total")?;
            if total > LIMIT as u64 || entries.len() as u64 > total {
                return Err("invalid provider pagination total");
            }
            if entries.len() as u64 == total && pagination["next_page"].is_null() {
                return Ok(entries);
            }
            if list.is_empty() || pagination["next_page"].as_u64() != Some(u64::from(page + 1)) {
                return Err("incomplete provider catalog");
            }
        }
    }
    Err("provider pagination limit exceeded")
}

// Operator command only; requests are GETs to fixed HTTPS hosts with no redirects.
// No provider or catalog-import credential is required by the API process.
pub async fn refresh(service: Service) -> std::result::Result<(), String> {
    if service != Service::Cloud {
        return Err("catalog refresh requires Cloud".into());
    }
    let provider =
        std::env::var("NEUMAE_CLOUD_CATALOG_PROVIDER").map_err(|_| "missing catalog provider")?;
    let token_name = match provider.as_str() {
        "digitalocean" => "NEUMAE_CLOUD_DIGITALOCEAN_CATALOG_TOKEN",
        "hetzner" => "NEUMAE_CLOUD_HETZNER_CATALOG_TOKEN",
        _ => return Err("unsupported catalog provider".into()),
    };
    let token = std::env::var(token_name).map_err(|_| "missing catalog token")?;
    if token.is_empty() {
        return Err("missing catalog token".into());
    }
    let url = std::env::var("NEUMAE_CLOUD_CATALOG_DATABASE_URL")
        .map_err(|_| "missing catalog database URL")?;
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .acquire_timeout(Duration::from_secs(5))
        .connect(&url)
        .await
        .map_err(|_| "catalog database connection failed")?;
    let surface: String =
        sqlx::query_scalar("SELECT service FROM public.neumae_platform_meta WHERE singleton")
            .fetch_one(&pool)
            .await
            .map_err(|_| "catalog database identity check failed")?;
    if surface != "cloud" {
        return Err("catalog database identity mismatch".into());
    }
    let mut tx = pool
        .begin()
        .await
        .map_err(|_| "catalog import transaction failed")?;
    let allowed: bool = sqlx::query_scalar("SELECT has_function_privilege(current_user,'public.neumae_cloud_catalog_replace(text,jsonb)','EXECUTE')")
        .fetch_one(&mut *tx).await.map_err(|_| "catalog import permission check failed")?;
    if !allowed {
        return Err("catalog importer permission missing".into());
    }
    let locked: bool =
        sqlx::query_scalar("SELECT pg_try_advisory_xact_lock(hashtextextended($1,419))")
            .bind(&provider)
            .fetch_one(&mut *tx)
            .await
            .map_err(|_| "catalog lock failed")?;
    if !locked {
        return Err("provider refresh already running".into());
    }
    let client = Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|_| "catalog HTTP client failed")?;
    let catalog = tokio::time::timeout(Duration::from_secs(120), async {
        match provider.as_str() {
            "digitalocean" => {
                let sizes = pages(
                    &client,
                    &token,
                    "https://api.digitalocean.com/v2/sizes",
                    "sizes",
                    true,
                )
                .await?;
                digitalocean(&sizes)
            }
            "hetzner" => {
                let types = pages(
                    &client,
                    &token,
                    "https://api.hetzner.cloud/v1/server_types",
                    "server_types",
                    false,
                )
                .await?;
                let pricing = get(
                    &client,
                    &token,
                    "https://api.hetzner.cloud/v1/pricing",
                    None,
                )
                .await?;
                hetzner(&types, &pricing["pricing"])
            }
            _ => Err("unsupported catalog provider"),
        }
    })
    .await
    .map_err(|_| "catalog refresh timed out")??;
    let encoded = serde_json::to_string(&catalog).map_err(|_| "catalog encoding failed")?;
    let _: uuid::Uuid =
        sqlx::query_scalar("SELECT public.neumae_cloud_catalog_replace($1,$2::jsonb)")
            .bind(&provider)
            .bind(&encoded)
            .fetch_one(&mut *tx)
            .await
            .map_err(|_| "catalog import rejected")?;
    tx.commit()
        .await
        .map_err(|_| "catalog import commit failed")?;
    tracing::info!(provider = %provider, count = catalog.len(), "provider catalog refreshed");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn digitalocean_normalizes_real_shape_without_availability_guarantee() {
        let s: Value = serde_json::from_str(r#"{"slug":"gpu-h100","available":true,"vcpus":8,"memory":32768,"disk":500,"price_hourly":0.00743999984115362,"price_monthly":5,"regions":["nyc1","tor1"],"gpu_info":{"count":1,"model":"nvidia_h100","vram":{"amount":80,"unit":"gib"}}}"#).unwrap();
        let offers = digitalocean(std::slice::from_ref(&s)).unwrap();
        assert_eq!(offers.len(), 2);
        assert_eq!(offers[0].hourly, "0.00743999984115362");
        assert_eq!(offers[0].resource_kind, "gpu");
        assert_eq!(offers[0].gpu_memory, "80");
        assert_eq!(offers[0].availability, "listed");
        assert!(digitalocean(&[s.clone(), s]).is_err());
        assert!(digitalocean(&[json!({"slug":"x","available":true})]).is_err());
    }

    #[test]
    fn hetzner_preserves_account_currency_net_prices_and_storage_unit() {
        let s = json!({"name":"cx22","cores":2,"memory":4,"disk":40,
          "locations":[{"name":"fsn1","deprecation":null},{"name":"nbg1","deprecation":{"unavailable_after":"2027-01-01"}}],
          "prices":[{"location":"fsn1","price_hourly":{"net":"0.0050"},"price_monthly":{"net":"3.2900"}},
                    {"location":"nbg1","price_hourly":{"net":"0.0060"},"price_monthly":{"net":"3.3900"}}]});
        let prices = json!({"currency":"EUR","volume":{"price_per_gb_month":{"net":"0.0440"}}});
        let offers = hetzner(&[s], &prices).unwrap();
        assert_eq!(offers[0].currency, "EUR");
        assert_eq!(offers[0].tax_basis, "net");
        assert_eq!(offers[0].hourly, "0.005");
        assert_eq!(offers[1].availability, "unavailable");
        assert_eq!(offers[2].billing_unit, "gb");
        assert_eq!(offers[2].availability, "unknown");
        assert_eq!(offers[2].monthly, "0.044");
    }
}
