# Neumae backend — BE-01 through BE-05

Independent Rust Foundation and Cloud APIs; existing Next.js apps default to preview mode; BE-02 adds opt-in connected accounts.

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
# Install browser-test dependencies from the root before running integration.
(cd .. && pnpm install --frozen-lockfile && pnpm exec playwright install --with-deps chromium)
bash scripts/integration.sh
cd ..
node scripts/generate-platform-contract.mjs --check
```

The integration script creates and removes its own disposable Compose project and volumes; it tests real dependencies, idempotent migration, wrong-surface rejection, runtime privilege limits and a cache outage. It requires Docker, pnpm, and Playwright Chromium. It builds and starts both connected Next.js apps and runs a real browser login against disposable Keycloak, including the account proxy, session isolation, onboarding, and logout. Ports 3000 and 3001 must be free. Never point the script at real infrastructure.

## Next approval gate

BE-02: real identity, sessions and tenant/workspace isolation (approved development slice; see below). No customer accounts, private intelligence, contributors, training jobs, or live cloud deployments are activated by BE-01.

## BE-02 — connected accounts (local development)

The account and tenancy APIs are opt-in. Use the existing per-surface database setup above and migrate both databases first. Generate identity-provider credentials in a private directory outside the repository, once per disposable stack:

```sh
cd backend
python3 scripts/local-auth-env.py "$HOME/.neumae-local-identity"
set -a
. "$HOME/.neumae-local-identity/identity.env"
. ./.env.local
set +a
docker compose -p neumae-identity-local -f ../infrastructure/backend/compose.identity.yml up -d
# Keycloak: http://127.0.0.1:18090/realms/neumae
# Mailpit local-only mailbox: http://127.0.0.1:18025
PORT=8080 cargo run --locked --bin neumae-foundation-api
# In another terminal, source both env files and run:
PORT=8081 cargo run --locked --bin neumae-cloud-api
```

In two separate frontend terminals from the repository root (use the exact loopback origins, not localhost):

```sh
NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE=connected NEXT_PUBLIC_NEUMAE_REGISTRATION_ENABLED=true NEUMAE_ACCOUNT_MODE=connected NEUMAE_ACCOUNT_API_URL=http://127.0.0.1:8080 pnpm dev:foundation
NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE=connected NEXT_PUBLIC_NEUMAE_REGISTRATION_ENABLED=true NEUMAE_ACCOUNT_MODE=connected NEUMAE_ACCOUNT_API_URL=http://127.0.0.1:8081 pnpm dev:cloud
```

Browse http://127.0.0.1:3000 and http://127.0.0.1:3001. The flags are build-time public flags plus runtime server flag. The proxy only supports explicit account routes, not arbitrary upstream URLs. To tear down _disposable identity data only_, run `docker compose -p neumae-identity-local -f ../infrastructure/backend/compose.identity.yml down -v` using the same env file; remove the private configuration directory only when no longer needed. Never commit its generated files.

The realm allows local registration, verification and recovery via the disposable mail sink. A real MFA/ACR 2 mapping must be configured and verified at the identity provider before privileged operations are enabled. Production registration is refused by Rust in connected mode. Read [ADR 0013](../docs/decisions/0013-identity-tenancy.md) for the remaining security gates and limitations. Run the disposable integration script for real database role and cross-tenant tests. No live model/compute data is served by the account endpoints.

## BE-03 — organization and workspace lifecycle

Connected accounts support additional organizations and institutions, initial and additional workspaces, scoped workspace lookup, renaming, active invitation lists, membership removal and workspace-grant revocation. Apply migrations through version 0003 to both independent stores before starting the APIs. Review [ADR 0014](../docs/decisions/0014-organization-workspaces.md) for allowed products, authorization and release gates. Shared management requires verified strong authentication. No production registration or infrastructure deployment is activated.

## BE-04 — Foundation contributor applications and membership

Foundation only: see [ADR 0015](../docs/decisions/0015-contributor-programme.md). The connected Foundation contributor programme supports real founding applications, review, appeals, membership designations and opt-in profiles. Review authority is separately provisioned by a verified governance operator using the migration-owner connection; strong authentication is mandatory. No organization role, contributor level or designation directly activates training, compute, compensation or model access. The existing disposable integration script tests the workflow using the runtime database role and connected browser. No new services, costs or deployment changes.

## BE-05 — Foundation model registry and governed release metadata

See [ADR 0016](../docs/decisions/0016-model-release-registry.md). Authorized model authors can register projects and immutable version documentation with reported artifact manifests. Independent reviewers and release authorities record decisions before publication. Published metadata only is available publicly; no model weight hosting, inference, artifact verification service or training execution. The Foundation registry uses its own grants and migrations, never Cloud tenant roles. No new dependencies or services.
