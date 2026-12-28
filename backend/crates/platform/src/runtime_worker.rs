mod provider;

use crate::Service;
use lapin::{
    Connection, ConnectionProperties,
    options::{BasicAckOptions, BasicGetOptions, BasicNackOptions, QueueDeclareOptions},
    types::FieldTable,
};
use provider::{DockerFixtures, Provider, Status};
use serde::Deserialize;
use sqlx::{PgPool, postgres::PgPoolOptions};
use std::time::Duration;
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Notification {
    version: u8,
    surface: String,
    event_id: Uuid,
    execution_id: Uuid,
}

#[derive(Deserialize)]
struct RawLease {
    id: Uuid,
    lease_token: Uuid,
    profile: String,
    fixture: String,
    cpu_millis: String,
    memory_mib: String,
    disk_mib: String,
    gpu_count: String,
}

struct Lease {
    id: Uuid,
    token: Uuid,
    profile: String,
    fixture: String,
    cpu_millis: u32,
    memory_mib: u32,
    disk_mib: u32,
    gpu_count: String,
}

impl Lease {
    fn from_raw(raw: RawLease, id: Uuid) -> Result<Self, &'static str> {
        let cpu = raw
            .cpu_millis
            .parse()
            .map_err(|_| "invalid lease resource")?;
        let memory = raw
            .memory_mib
            .parse()
            .map_err(|_| "invalid lease resource")?;
        let disk = raw.disk_mib.parse().map_err(|_| "invalid lease resource")?;
        // Disposable CI capacity ceiling, deliberately smaller than API admission.
        if raw.id != id
            || raw.gpu_count != "0"
            || !(250..=2000).contains(&cpu)
            || !(256..=2048).contains(&memory)
            || !(64..=512).contains(&disk)
        {
            return Err("fixture lease outside development bounds");
        }
        Ok(Self {
            id,
            token: raw.lease_token,
            profile: raw.profile,
            fixture: raw.fixture,
            cpu_millis: cpu,
            memory_mib: memory,
            disk_mib: disk,
            gpu_count: raw.gpu_count,
        })
    }

    #[cfg(test)]
    fn test() -> Self {
        Self {
            id: Uuid::new_v4(),
            token: Uuid::new_v4(),
            profile: "python-base".into(),
            fixture: "isolation".into(),
            cpu_millis: 500,
            memory_mib: 256,
            disk_mib: 64,
            gpu_count: "0".into(),
        }
    }
}

async fn heartbeat(pool: &PgPool, lease: &Lease, running: bool) -> Result<String, &'static str> {
    tokio::time::timeout(
        Duration::from_secs(4),
        sqlx::query_scalar("SELECT public.neumae_execution_heartbeat($1,$2,$3)")
            .bind(lease.id)
            .bind(lease.token)
            .bind(running)
            .fetch_one(pool),
    )
    .await
    .map_err(|_| "worker heartbeat timed out")?
    .map_err(|_| "worker lease unavailable")
}

async fn finish(pool: &PgPool, lease: &Lease, outcome: &str) -> Result<(), &'static str> {
    tokio::time::timeout(
        Duration::from_secs(4),
        sqlx::query("SELECT public.neumae_execution_finish($1,$2,$3,true)")
            .bind(lease.id)
            .bind(lease.token)
            .bind(outcome)
            .execute(pool),
    )
    .await
    .map_err(|_| "worker settlement timed out")?
    .map_err(|_| "worker settlement rejected")?;
    Ok(())
}

async fn execute(
    pool: &PgPool,
    lease: &Lease,
    provider: &dyn Provider,
) -> Result<(), &'static str> {
    if heartbeat(pool, lease, false).await? == "cancelling" {
        return finish(pool, lease, "cancelled").await;
    }
    // Failed or uncertain creation is never settled: recovery must establish
    // whether a sandbox exists. It will remain reserved after lease expiry.
    let sandbox = provider.create(lease).await?;
    let outcome: Result<&str, &'static str> = async {
        if heartbeat(pool, lease, false).await? == "cancelling" {
            return Ok("cancelled");
        }
        provider.start(&sandbox).await?;
        loop {
            if heartbeat(pool, lease, true).await? == "cancelling" {
                return Ok("cancelled");
            }
            match provider.status(&sandbox).await? {
                Status::Running => tokio::time::sleep(Duration::from_secs(1)).await,
                Status::Exited { code, oom } => {
                    return Ok(if code == 0 && !oom {
                        "succeeded"
                    } else {
                        "failed"
                    });
                }
            }
        }
    }
    .await;
    // Always attempt only this specific sandbox's teardown, including lease
    // loss. No release on uncertain termination, no host-wide cleanup.
    provider.destroy(&sandbox).await?;
    let outcome: &str = outcome?;
    let final_state = heartbeat(pool, lease, false).await?;
    let outcome = if final_state == "cancelling" {
        "cancelled"
    } else {
        outcome
    };
    finish(pool, lease, outcome).await
}

async fn consume_once(
    service: Service,
    pool: &PgPool,
    channel: &lapin::Channel,
    provider: &dyn Provider,
) -> Result<bool, &'static str> {
    let queue = format!("neumae.{}.execution.v1", service.name());
    let Some(message) = channel
        .basic_get(&queue, BasicGetOptions { no_ack: false })
        .await
        .map_err(|_| "worker queue unavailable")?
    else {
        return Ok(false);
    };
    let notification = if message.delivery.data.len() <= 512 {
        serde_json::from_slice::<Notification>(&message.delivery.data).ok()
    } else {
        None
    };
    let Some(note) = notification.filter(|n| {
        n.version == 1
            && n.surface == service.name()
            && n.event_id.get_version_num() == 4
            && n.execution_id.get_version_num() == 4
    }) else {
        message
            .delivery
            .nack(BasicNackOptions {
                multiple: false,
                requeue: false,
            })
            .await
            .map_err(|_| "worker invalid-message rejection failed")?;
        return Ok(true);
    };
    let claim = tokio::time::timeout(
        Duration::from_secs(4),
        sqlx::query_scalar::<_, Option<String>>(
            "SELECT public.neumae_execution_claim_fixture($1)::text",
        )
        .bind(note.execution_id)
        .fetch_one(pool),
    )
    .await;
    let claimed = match claim {
        Ok(Ok(value)) => value,
        _ => {
            // An unapproved or ambiguous job is not consumed; stop this worker
            // rather than spin against the production application queue.
            message
                .delivery
                .nack(BasicNackOptions {
                    multiple: false,
                    requeue: true,
                })
                .await
                .map_err(|_| "worker requeue failed")?;
            return Err("fixture claim rejected");
        }
    };
    // A crash after durable claim cannot create a duplicate lease. Expiry
    // quarantines rather than retrying the potentially still running workload.
    message
        .delivery
        .ack(BasicAckOptions::default())
        .await
        .map_err(|_| "worker acknowledgement failed")?;
    if let Some(value) = claimed {
        let raw = serde_json::from_str(&value).map_err(|_| "invalid worker lease")?;
        let lease = Lease::from_raw(raw, note.execution_id)?;
        execute(pool, &lease, provider).await?;
    }
    Ok(true)
}

pub async fn run(service: Service) -> Result<(), String> {
    // This command is not available to the HTTP server; explicit operator
    // opt-in and a disposable broker/DB plus a separately authorized worker.
    let prefix = service.env_prefix();
    if std::env::var(format!("{prefix}EXECUTION_WORKER_MODE")).as_deref()
        != Ok("trusted-disposable-fixtures")
    {
        return Err("worker requires explicit disposable fixture mode".into());
    }
    let database = std::env::var(format!("{prefix}EXECUTION_WORKER_DATABASE_URL"))
        .map_err(|_| "worker database not configured")?;
    let broker = std::env::var(format!("{prefix}EXECUTION_WORKER_AMQP_URL"))
        .map_err(|_| "worker broker not configured")?;
    let pool = PgPoolOptions::new()
        .max_connections(1)
        .acquire_timeout(Duration::from_secs(4))
        .connect(&database)
        .await
        .map_err(|_| "worker database unavailable")?;
    let actual: String =
        sqlx::query_scalar("SELECT service FROM public.neumae_platform_meta WHERE singleton")
            .fetch_one(&pool)
            .await
            .map_err(|_| "worker database identity unavailable")?;
    if actual != service.name() {
        return Err("worker surface mismatch".into());
    }
    let connection = Connection::connect(&broker, ConnectionProperties::default())
        .await
        .map_err(|_| "worker broker unavailable")?;
    let channel = connection
        .create_channel()
        .await
        .map_err(|_| "worker channel unavailable")?;
    channel
        .queue_declare(
            &format!("neumae.{}.execution.v1", service.name()),
            QueueDeclareOptions {
                durable: true,
                ..Default::default()
            },
            FieldTable::default(),
        )
        .await
        .map_err(|_| "worker queue unavailable")?;
    loop {
        if !consume_once(service, &pool, &channel, &DockerFixtures).await? {
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }
}

#[cfg(test)]
pub(crate) async fn consume_fixture_once(
    service: Service,
    pool: &PgPool,
    channel: &lapin::Channel,
) -> Result<bool, &'static str> {
    consume_once(service, pool, channel, &DockerFixtures).await
}
