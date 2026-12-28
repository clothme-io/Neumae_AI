//! Separate publisher and rehearsal worker; Cloud only. Never provision resources.
mod provider;

use crate::Service;
use lapin::{
    BasicProperties, Channel, Connection, ConnectionProperties,
    options::{
        BasicAckOptions, BasicGetOptions, BasicNackOptions, BasicPublishOptions,
        ConfirmSelectOptions, QueueDeclareOptions,
    },
    publisher_confirm::Confirmation,
    types::FieldTable,
};
use provider::{CatalogCpuRehearsal, RehearsalAdapter};
use serde::{Deserialize, Serialize};
use sqlx::{PgPool, postgres::PgPoolOptions};
use std::time::Duration;
use uuid::Uuid;

const QUEUE: &str = "neumae.cloud.deployment-rehearsal.v1";

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Notification {
    version: u8,
    surface: String,
    event_id: Uuid,
    deployment_id: Uuid,
}

#[derive(Deserialize)]
struct Claim {
    disposition: String,
    fence: Option<Uuid>,
    provider: Option<String>,
    resource_kind: Option<String>,
}

fn cloud_only(service: Service) -> Result<(), String> {
    if service != Service::Cloud {
        return Err("deployment rehearsal is Cloud only".into());
    }
    Ok(())
}

async fn database(url: &str) -> Result<PgPool, String> {
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect(url)
        .await
        .map_err(|_| "deployment database unavailable")?;
    let actual: String =
        sqlx::query_scalar("SELECT service FROM public.neumae_platform_meta WHERE singleton")
            .fetch_one(&pool)
            .await
            .map_err(|_| "deployment database identity unavailable")?;
    if actual != "cloud" {
        return Err("deployment database surface mismatch".into());
    }
    Ok(pool)
}

async fn broker(url: &str) -> Result<(Connection, Channel), String> {
    let connection = Connection::connect(url, ConnectionProperties::default())
        .await
        .map_err(|_| "deployment broker unavailable")?;
    let channel = connection
        .create_channel()
        .await
        .map_err(|_| "deployment channel unavailable")?;
    channel
        .queue_declare(
            QUEUE,
            QueueDeclareOptions {
                durable: true,
                ..Default::default()
            },
            FieldTable::default(),
        )
        .await
        .map_err(|_| "deployment queue unavailable")?;
    Ok((connection, channel))
}

pub async fn dispatch_once(service: Service) -> Result<(), String> {
    cloud_only(service)?;
    let db = std::env::var("NEUMAE_CLOUD_DEPLOYMENT_DISPATCH_DATABASE_URL")
        .map_err(|_| "deployment dispatcher database not configured")?;
    let amqp = std::env::var("NEUMAE_CLOUD_DEPLOYMENT_DISPATCH_AMQP_URL")
        .map_err(|_| "deployment dispatcher broker not configured")?;
    tokio::time::timeout(Duration::from_secs(45), publish(&db, &amqp))
        .await
        .map_err(|_| "deployment dispatcher timed out".to_string())?
}

async fn publish(db: &str, amqp: &str) -> Result<(), String> {
    let pool = database(db).await?;
    let next: Option<(Uuid, Uuid, Uuid)> =
        sqlx::query_as("SELECT * FROM public.neumae_deployment_outbox_take()")
            .fetch_optional(&pool)
            .await
            .map_err(|_| "deployment outbox unavailable")?;
    let Some((event_id, deployment_id, fence)) = next else {
        return Ok(());
    };
    let (_connection, channel) = broker(amqp).await?;
    channel
        .confirm_select(ConfirmSelectOptions::default())
        .await
        .map_err(|_| "deployment publisher confirms unavailable")?;
    let payload = serde_json::to_vec(&Notification {
        version: 1,
        surface: "cloud".into(),
        event_id,
        deployment_id,
    })
    .map_err(|_| "deployment notification invalid")?;
    let confirmation = channel
        .basic_publish(
            "",
            QUEUE,
            BasicPublishOptions {
                mandatory: true,
                ..Default::default()
            },
            &payload,
            BasicProperties::default()
                .with_delivery_mode(2)
                .with_content_type("application/json".into())
                .with_message_id(event_id.to_string().into()),
        )
        .await
        .map_err(|_| "deployment publish failed")?
        .await
        .map_err(|_| "deployment confirmation failed")?;
    if !matches!(confirmation, Confirmation::Ack(None)) {
        return Err("deployment notification not confirmed".into());
    }
    let ack: bool = sqlx::query_scalar("SELECT public.neumae_deployment_outbox_ack($1,$2)")
        .bind(event_id)
        .bind(fence)
        .fetch_one(&pool)
        .await
        .map_err(|_| "deployment outbox acknowledgement failed")?;
    if !ack {
        return Err("deployment outbox fence expired".into());
    }
    Ok(())
}

pub async fn work_once(service: Service) -> Result<(), String> {
    cloud_only(service)?;
    let db = std::env::var("NEUMAE_CLOUD_DEPLOYMENT_WORKER_DATABASE_URL")
        .map_err(|_| "deployment worker database not configured")?;
    let amqp = std::env::var("NEUMAE_CLOUD_DEPLOYMENT_WORKER_AMQP_URL")
        .map_err(|_| "deployment worker broker not configured")?;
    tokio::time::timeout(
        Duration::from_secs(45),
        consume(&db, &amqp, &CatalogCpuRehearsal),
    )
    .await
    .map_err(|_| "deployment worker timed out".to_string())?
}

fn notification(payload: &[u8]) -> Option<Notification> {
    if payload.len() > 512 {
        return None;
    }
    serde_json::from_slice::<Notification>(payload)
        .ok()
        .filter(|n| {
            n.version == 1
                && n.surface == "cloud"
                && n.event_id.get_version_num() == 4
                && n.deployment_id.get_version_num() == 4
        })
}

async fn consume(db: &str, amqp: &str, adapter: &dyn RehearsalAdapter) -> Result<(), String> {
    let pool = database(db).await?;
    let (_connection, channel) = broker(amqp).await?;
    let Some(message) = channel
        .basic_get(QUEUE, BasicGetOptions { no_ack: false })
        .await
        .map_err(|_| "deployment receive failed")?
    else {
        return Ok(());
    };
    let Some(note) = notification(&message.delivery.data) else {
        message
            .delivery
            .nack(BasicNackOptions {
                multiple: false,
                requeue: false,
            })
            .await
            .map_err(|_| "invalid deployment message rejection failed")?;
        return Ok(());
    };
    // An error leaves the delivery unacknowledged; closing the isolated process requeues it.
    let body: String = sqlx::query_scalar("SELECT public.neumae_deployment_claim($1,$2)::text")
        .bind(note.event_id)
        .bind(note.deployment_id)
        .fetch_one(&pool)
        .await
        .map_err(|_| "deployment worker claim failed")?;
    let claim: Claim = serde_json::from_str(&body).map_err(|_| "deployment claim invalid")?;
    let disposition = match claim.disposition.as_str() {
        "claimed" => {
            let fence = claim.fence.ok_or("deployment fence absent")?;
            let provider = claim.provider.ok_or("deployment provider absent")?;
            let resource = claim.resource_kind.ok_or("deployment resource absent")?;
            let outcome = adapter.validate(&provider, &resource).code();
            sqlx::query_scalar::<_, String>("SELECT public.neumae_deployment_complete($1,$2,$3)")
                .bind(note.deployment_id)
                .bind(fence)
                .bind(outcome)
                .fetch_one(&pool)
                .await
                .map_err(|_| "deployment completion failed")?
        }
        "done" | "busy" | "invalid" => claim.disposition,
        _ => return Err("unknown deployment disposition".into()),
    };
    match disposition.as_str() {
        "done" => message
            .delivery
            .ack(BasicAckOptions::default())
            .await
            .map_err(|_| "deployment acknowledgement failed".into()),
        "busy" | "stale" | "invalid" => message
            .delivery
            .nack(BasicNackOptions {
                multiple: false,
                requeue: disposition != "invalid",
            })
            .await
            .map_err(|_| "deployment rejection failed".into()),
        _ => Err("unknown deployment settlement".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_wrong_surface_version_and_unexpected_payload() {
        assert!(cloud_only(Service::Foundation).is_err());
        let payload = serde_json::json!({
            "version":1,"surface":"cloud","event_id":Uuid::new_v4(),"deployment_id":Uuid::new_v4()
        });
        assert!(notification(&serde_json::to_vec(&payload).unwrap()).is_some());
        let mut wrong = payload.clone();
        wrong["surface"] = serde_json::json!("foundation");
        assert!(notification(&serde_json::to_vec(&wrong).unwrap()).is_none());
        wrong = payload;
        wrong["token"] = serde_json::json!("untrusted");
        assert!(notification(&serde_json::to_vec(&wrong).unwrap()).is_none());
    }
}
