use crate::{
    application::{Probe, ProbeResult},
    config::Connections,
    domain::Service,
};
use lapin::{Connection, ConnectionProperties};
use sqlx::postgres::{PgPool, PgPoolOptions};
use std::time::Duration;

pub struct Infrastructure {
    service: Service,
    pub(crate) database: PgPool,
    broker: String,
    pub(crate) cache: redis::Client,
}

impl Infrastructure {
    pub fn new(
        service: Service,
        connections: Connections,
        timeout: Duration,
    ) -> Result<Self, &'static str> {
        let database = PgPoolOptions::new()
            .max_connections(5)
            .acquire_timeout(timeout)
            .connect_lazy(&connections.database)
            .map_err(|_| "invalid database configuration")?;
        let cache =
            redis::Client::open(connections.cache).map_err(|_| "invalid cache configuration")?;
        Ok(Self {
            service,
            database,
            broker: connections.broker,
            cache,
        })
    }
}

impl Probe for Infrastructure {
    fn database(&self) -> ProbeResult<'_> {
        Box::pin(async {
            let identity = sqlx::query_scalar::<_, String>(
                "SELECT service FROM neumae_platform_meta WHERE singleton = true",
            )
            .fetch_one(&self.database)
            .await;
            matches!(identity, Ok(name) if name == self.service.name())
        })
    }

    fn broker(&self) -> ProbeResult<'_> {
        Box::pin(async {
            let Ok(connection) =
                Connection::connect(&self.broker, ConnectionProperties::default()).await
            else {
                return false;
            };
            let ready = match connection.create_channel().await {
                Ok(channel) => channel.close(200, "readiness probe").await.is_ok(),
                Err(_) => false,
            };
            let closed = connection.close(200, "readiness probe").await.is_ok();
            ready && closed
        })
    }

    fn cache(&self) -> ProbeResult<'_> {
        Box::pin(async {
            let Ok(mut connection) = self.cache.get_multiplexed_async_connection().await else {
                return false;
            };
            matches!(redis::cmd("PING").query_async::<String>(&mut connection).await, Ok(pong) if pong == "PONG")
        })
    }
}

static FOUNDATION: sqlx::migrate::Migrator = sqlx::migrate!("../../migrations/foundation");
static CLOUD: sqlx::migrate::Migrator = sqlx::migrate!("../../migrations/cloud");

pub async fn migrate(service: Service, url: &str) -> Result<(), &'static str> {
    let pool = PgPoolOptions::new()
        .max_connections(2)
        .acquire_timeout(Duration::from_secs(10))
        .connect(url)
        .await
        .map_err(|_| "migration database connection failed")?;
    let migrator = match service {
        Service::Foundation => &FOUNDATION,
        Service::Cloud => &CLOUD,
    };
    let result = migrator
        .run(&pool)
        .await
        .map_err(|_| "migration failed; check migration target, permissions, and history");
    pool.close().await;
    result
}
