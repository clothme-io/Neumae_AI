# Neumae backend — BE-01

Independent Rust Foundation and Cloud APIs; existing Next.js apps remain unchanged and preview-backed.

## Local development

Install Rust via rustup and Docker Compose. From the repository root:

```sh
cd backend
# Generate once per disposable stack. Keep the file private and reuse it until teardown.
(umask 077; bash scripts/local-env.sh > .env.local)
set -a
. ./.env.local
set +a
docker compose -f ../infrastructure/backend/compose.yml up -d --wait
cargo run --locked --bin neumae-foundation-api -- --migrate
cargo run --locked --bin neumae-cloud-api -- --migrate
PORT=8080 cargo run --locked --bin neumae-foundation-api
# In another terminal, source the same local .env.local environment:
PORT=8081 cargo run --locked --bin neumae-cloud-api
```

Set only the service's own connection variables in deployed environments. Never copy locally generated credentials into Railway. Never commit .env.local. Destroy disposable volumes before regenerating credentials for an existing development stack. The checked-in local Compose stack binds development dependencies to loopback on distinct ports, uses distinct network scopes, credentials and databases, and is not a production template. Local container tags are development defaults; pin tested digests before deployment.

| Endpoint                 | Meaning                                                                       |
| ------------------------ | ----------------------------------------------------------------------------- |
| GET /health/live         | 200 when the process serves HTTP                                              |
| GET /health/ready        | 200 only when database identity, AMQP and cache checks succeed; otherwise 503 |
| GET /api/v1/openapi.json | Actual operational API contract                                               |

For no-dependency diagnostics: `NEUMAE_RUNTIME_MODE=standalone PORT=8080 cargo run --locked --bin neumae-foundation-api`. It returns 503 on readiness; this is not a deployable connected service.

## Development deployment on Railway (not provisioned)

Create two separately named backend services only after approval. Root build context is the repository root; Dockerfile is `infrastructure/backend/Dockerfile`; build argument `SERVICE` is `foundation` or `cloud`. Use private networks and separate PostgreSQL databases/roles, RabbitMQ credentials/vhosts or instances, and Dragonfly instances. Configure `NEUMAE_RUNTIME_MODE=connected`, the surface-specific runtime URLs from secret references, `HOST=0.0.0.0` and the platform-provided `PORT`. Use TLS where supported and required; keep dependency services private and configure access policies. Do not attach migration credentials to the API runtime.

Before starting an API, an authorized migration job with the same image must run `/usr/local/bin/neumae-api --migrate` with that surface's migration database URL. Provision `neumae_runtime` (NOLOGIN), a dedicated runtime login that is only a member of it, and a distinct migration login with schema ownership first. Grant runtime role schema usage; do not grant runtime schema creation or table ownership. Review backup, restore, secrets, networking, TLS and role grants before any non-disposable deployment. Use `/health/ready` for deployment gating and `/health/live` for process restarts. The development example uses loopback, not public database endpoints.

## Checks

```sh
cargo fmt --all -- --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
bash scripts/integration.sh
cd ..
node scripts/generate-platform-contract.mjs --check
```

The integration script creates and removes its own disposable Compose project and volumes; it tests real dependencies, idempotent migration, wrong-surface rejection, runtime privilege limits and a cache outage. It requires Docker. Never point the script at real infrastructure.

## Next approval gate

BE-02: real identity, sessions and tenant/workspace isolation (design and approval first). No customer accounts, private intelligence, contributors, training jobs, or live cloud deployments are activated by BE-01.
