// A separate, explicit dispatcher process. No provider, execution or sandbox
// credentials are accepted by this process. PostgreSQL owns all job state.
use crate::Service;
use lapin::{
    BasicProperties, Connection, ConnectionProperties,
    options::{BasicPublishOptions, ConfirmSelectOptions, QueueDeclareOptions},
    publisher_confirm::Confirmation,
    types::FieldTable,
};
use sqlx::postgres::PgPoolOptions;
use std::time::Duration;
use uuid::Uuid;

pub async fn once(service: Service) -> Result<(), String> {
    let database = std::env::var(format!(
        "{}EXECUTION_DISPATCH_DATABASE_URL",
        service.env_prefix()
    ))
    .map_err(|_| "dispatcher database not configured")?;
    let broker = std::env::var(format!(
        "{}EXECUTION_DISPATCH_AMQP_URL",
        service.env_prefix()
    ))
    .map_err(|_| "dispatcher broker not configured")?;
    tokio::time::timeout(
        Duration::from_secs(45),
        dispatch(service, &database, &broker),
    )
    .await
    .map_err(|_| "dispatcher timed out".to_string())?
}

pub(crate) async fn dispatch(service: Service, database: &str, broker: &str) -> Result<(), String> {
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .connect(database)
        .await
        .map_err(|_| "dispatcher database unavailable")?;
    let actual: String =
        sqlx::query_scalar("SELECT service FROM public.neumae_platform_meta WHERE singleton")
            .fetch_one(&pool)
            .await
            .map_err(|_| "dispatcher database identity unavailable")?;
    if actual != service.name() {
        return Err("dispatcher surface mismatch".into());
    }
    let event: Option<(Uuid, Uuid, Uuid, String)> =
        sqlx::query_as("SELECT * FROM public.neumae_execution_outbox_take()")
            .fetch_optional(&pool)
            .await
            .map_err(|_| "dispatcher outbox unavailable")?;
    let Some((event_id, execution_id, fence, surface)) = event else {
        return Ok(());
    };
    if surface != service.name() {
        return Err("dispatcher surface mismatch".into());
    }
    let connection = Connection::connect(broker, ConnectionProperties::default())
        .await
        .map_err(|_| "dispatcher broker unavailable")?;
    let channel = connection
        .create_channel()
        .await
        .map_err(|_| "dispatcher channel unavailable")?;
    let queue = format!("neumae.{}.execution.v1", service.name());
    channel
        .queue_declare(
            &queue,
            QueueDeclareOptions {
                durable: true,
                ..Default::default()
            },
            FieldTable::default(),
        )
        .await
        .map_err(|_| "dispatcher queue unavailable")?;
    channel
        .confirm_select(ConfirmSelectOptions::default())
        .await
        .map_err(|_| "dispatcher confirms unavailable")?;
    let payload = serde_json::to_vec(&serde_json::json!({
        "version": 1,
        "surface": service.name(),
        "event_id": event_id,
        "execution_id": execution_id
    }))
    .map_err(|_| "dispatcher message invalid")?;
    let confirmation = channel
        .basic_publish(
            "",
            &queue,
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
        .map_err(|_| "dispatcher publish failed")?
        .await
        .map_err(|_| "dispatcher confirm failed")?;
    if !matches!(confirmation, Confirmation::Ack(None)) {
        return Err("dispatcher message not confirmed".into());
    }
    let acknowledged: bool = sqlx::query_scalar("SELECT public.neumae_execution_outbox_ack($1,$2)")
        .bind(event_id)
        .bind(fence)
        .fetch_one(&pool)
        .await
        .map_err(|_| "dispatcher acknowledgement failed")?;
    if !acknowledged {
        return Err("dispatcher acknowledgement fence expired".into());
    }
    Ok(())
}
