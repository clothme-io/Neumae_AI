#!/usr/bin/env bash
# Run from any directory. Exclusively targets the disposable local Compose stack.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Build connected Next.js applications before loading disposable service credentials.
(cd "$root" && NEXT_PUBLIC_FOUNDATION_URL=http://127.0.0.1:3000 \
  NEXT_PUBLIC_CLOUD_URL=http://127.0.0.1:3001 NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE=connected \
  NEXT_PUBLIC_NEUMAE_REGISTRATION_ENABLED=true pnpm build)
cd "$root/backend"
set -a
source <(bash scripts/local-env.sh)
set +a
compose=(docker compose -p neumae-be01-ci -f "$root/infrastructure/backend/compose.yml")
pids=()
identity_dir=""
identity_compose=(docker compose -p neumae-be02-ci -f "$root/infrastructure/backend/compose.identity.yml")
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  if [[ -n "$identity_dir" ]]; then
    "${identity_compose[@]}" --env-file "$identity_dir/identity.env" down -v --remove-orphans || true
    rm -rf "$identity_dir"
  fi
  "${compose[@]}" down -v --remove-orphans
}
trap cleanup EXIT
"${compose[@]}" up -d --wait --wait-timeout 180
cargo build --locked --workspace
for service in foundation cloud; do
  bin="target/debug/neumae-$service-api"
  "$bin" --migrate
  "$bin" --migrate
done
# Test real account RLS, separate sessions, membership permissions and invitations with runtime logins.
NEUMAE_BE02_TEST_FOUNDATION_URL="$NEUMAE_FOUNDATION_DATABASE_URL" \
NEUMAE_BE02_TEST_CLOUD_URL="$NEUMAE_CLOUD_DATABASE_URL" \
cargo test --locked -p neumae-platform real_database_account_and_isolation -- --ignored
NEUMAE_BE04_TEST_FOUNDATION_URL="$NEUMAE_FOUNDATION_DATABASE_URL" \
NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL="$NEUMAE_FOUNDATION_MIGRATION_DATABASE_URL" \
cargo test --locked -p neumae-platform real_database_contributor_programme -- --ignored
NEUMAE_BE04_TEST_FOUNDATION_URL="$NEUMAE_FOUNDATION_DATABASE_URL" \
NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL="$NEUMAE_FOUNDATION_MIGRATION_DATABASE_URL" \
cargo test --locked -p neumae-platform real_database_model_release_registry -- --ignored
NEUMAE_BE04_TEST_FOUNDATION_URL="$NEUMAE_FOUNDATION_DATABASE_URL" \
NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL="$NEUMAE_FOUNDATION_MIGRATION_DATABASE_URL" \
cargo test --locked -p neumae-platform real_database_proposals -- --ignored
NEUMAE_BE04_TEST_FOUNDATION_URL="$NEUMAE_FOUNDATION_DATABASE_URL" \
NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL="$NEUMAE_FOUNDATION_MIGRATION_DATABASE_URL" \
cargo test --locked -p neumae-platform real_database_lab_records -- --ignored
NEUMAE_BE04_TEST_FOUNDATION_URL="$NEUMAE_FOUNDATION_DATABASE_URL" \
NEUMAE_BE04_TEST_FOUNDATION_MIGRATION_URL="$NEUMAE_FOUNDATION_MIGRATION_DATABASE_URL" \
cargo test --locked -p neumae-platform real_database_lab_private_artifacts -- --ignored
# Atomic admission, dispatcher leases, independent worker failure, cancellation,
# quarantine, GPU gate and usage settlement in both physical databases.
for service in foundation cloud; do
  "${compose[@]}" exec -T "$service-db" psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d "$service" < scripts/execution-smoke.sql
done
# Independent login for the actual outbox publisher; never an API or sandbox credential.
dispatch_password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud --set=dispatch_password="$dispatch_password" <<'SQL'
CREATE ROLE neumae_rt02_dispatch_fixture LOGIN PASSWORD :'dispatch_password';
GRANT USAGE ON SCHEMA public TO neumae_rt02_dispatch_fixture;
GRANT SELECT ON public.neumae_platform_meta TO neumae_rt02_dispatch_fixture;
GRANT EXECUTE ON FUNCTION public.neumae_execution_outbox_take(),public.neumae_execution_outbox_ack(uuid,uuid) TO neumae_rt02_dispatch_fixture;
SQL
NEUMAE_BE02_TEST_CLOUD_URL="$NEUMAE_CLOUD_DATABASE_URL" \
NEUMAE_RT02_TEST_CLOUD_MIGRATION_URL="$NEUMAE_CLOUD_MIGRATION_DATABASE_URL" \
NEUMAE_RT02_TEST_CLOUD_DISPATCH_URL="postgres://neumae_rt02_dispatch_fixture:$dispatch_password@127.0.0.1:25432/cloud" \
NEUMAE_RT02_TEST_CLOUD_AMQP_URL="$NEUMAE_CLOUD_AMQP_URL" \
cargo test --locked -p neumae-platform real_database_concurrent_execution_admission -- --ignored
# Actual trusted CPU fixtures: independent DB logins, disposable Docker host.
docker build --target python-base -t neumae-python-base:ci "$root/infrastructure/runtime"
worker_a_password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
worker_b_password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud --set=worker_a_password="$worker_a_password" --set=worker_b_password="$worker_b_password" <<'SQL'
CREATE ROLE neumae_fixture_worker NOLOGIN;
CREATE ROLE rt03_worker_a LOGIN PASSWORD :'worker_a_password' IN ROLE neumae_fixture_worker;
CREATE ROLE rt03_worker_b LOGIN PASSWORD :'worker_b_password' IN ROLE neumae_fixture_worker;
INSERT INTO runtime_control.workers(login_name,enabled) VALUES ('rt03_worker_a',true),('rt03_worker_b',true);
SQL
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < "$root/infrastructure/runtime/fixture-worker-grants.sql"
NEUMAE_BE02_TEST_CLOUD_URL="$NEUMAE_CLOUD_DATABASE_URL" \
NEUMAE_RT02_TEST_CLOUD_MIGRATION_URL="$NEUMAE_CLOUD_MIGRATION_DATABASE_URL" \
NEUMAE_RT02_TEST_CLOUD_DISPATCH_URL="postgres://neumae_rt02_dispatch_fixture:$dispatch_password@127.0.0.1:25432/cloud" \
NEUMAE_RT02_TEST_CLOUD_AMQP_URL="$NEUMAE_CLOUD_AMQP_URL" \
NEUMAE_RT03_TEST_WORKER_A_URL="postgres://rt03_worker_a:$worker_a_password@127.0.0.1:25432/cloud" \
NEUMAE_RT03_TEST_WORKER_B_URL="postgres://rt03_worker_b:$worker_b_password@127.0.0.1:25432/cloud" \
cargo test --locked -p neumae-platform real_database_fixture_worker_isolation -- --ignored
unset dispatch_password worker_a_password worker_b_password
# Cloud only: project plans, stable environments, roles and optimistic versions.
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < scripts/cloud-plan-smoke.sql
NEUMAE_BE02_TEST_CLOUD_URL="$NEUMAE_CLOUD_DATABASE_URL" cargo test --locked -p neumae-platform real_cloud_plan_isolation_and_versions -- --ignored
# Catalog fixture imports use a separate role, not the API or runtime worker.
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud -c "CREATE ROLE neumae_catalog_importer NOLOGIN"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < "$root/infrastructure/backend/cloud-catalog-grants.sql"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < scripts/cloud-catalog-smoke.sql
# Cloud financial planning: catalog-derived estimates, operator policy, tenant envelope and role checks.
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud -c "CREATE ROLE neumae_pricing_operator NOLOGIN"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < "$root/infrastructure/backend/cloud-pricing-grants.sql"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < scripts/cloud-pricing-smoke.sql
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < scripts/cloud-blueprints-smoke.sql
# Deployment rehearsals: independent roles, real Postgres fencing and actual RabbitMQ handoff.
deployment_dispatch_password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
deployment_worker_password="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud --set=dispatch_password="$deployment_dispatch_password" --set=worker_password="$deployment_worker_password" <<'SQL'
CREATE ROLE neumae_deployment_dispatcher NOLOGIN;
CREATE ROLE neumae_deployment_worker NOLOGIN;
CREATE ROLE neumae_dep_dispatch_fixture LOGIN PASSWORD :'dispatch_password' IN ROLE neumae_deployment_dispatcher;
CREATE ROLE neumae_dep_worker_a LOGIN PASSWORD :'worker_password' IN ROLE neumae_deployment_worker;
CREATE ROLE neumae_dep_worker_b NOLOGIN IN ROLE neumae_deployment_worker;
SQL
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < "$root/infrastructure/backend/cloud-deployment-grants.sql"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -v broker_fixture=false -U neumae_bootstrap -d cloud < scripts/cloud-deployment-smoke.sql
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -v broker_fixture=true -U neumae_bootstrap -d cloud < scripts/cloud-deployment-smoke.sql
if target/debug/neumae-foundation-api --work-cloud-deployment-once; then
  echo "Foundation incorrectly accepted Cloud deployment worker" >&2
  exit 1
fi
for _ in 1 2; do
  NEUMAE_CLOUD_DEPLOYMENT_DISPATCH_DATABASE_URL="postgres://neumae_dep_dispatch_fixture:$deployment_dispatch_password@127.0.0.1:25432/cloud" \
  NEUMAE_CLOUD_DEPLOYMENT_DISPATCH_AMQP_URL="$NEUMAE_CLOUD_AMQP_URL" \
    target/debug/neumae-cloud-api --dispatch-cloud-deployment-once
  NEUMAE_CLOUD_DEPLOYMENT_WORKER_DATABASE_URL="postgres://neumae_dep_worker_a:$deployment_worker_password@127.0.0.1:25432/cloud" \
  NEUMAE_CLOUD_DEPLOYMENT_WORKER_AMQP_URL="$NEUMAE_CLOUD_AMQP_URL" \
    target/debug/neumae-cloud-api --work-cloud-deployment-once
done
deployment_state="$("${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud -Atc "SELECT state || ':' || attempts FROM cloud_deployments.jobs WHERE tenant_id='e2000000-0000-4000-8000-000000000001'")"
[[ "$deployment_state" == "validated:1" ]]
unset deployment_dispatch_password deployment_worker_password
# Rehearsal money ledger: separate tenant-assigned metering and reconciliation roles.
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud <<'SQL'
CREATE ROLE neumae_billing_meter NOLOGIN;
CREATE ROLE neumae_billing_reconciler NOLOGIN;
CREATE ROLE billing_meter_fixture NOLOGIN IN ROLE neumae_billing_meter;
CREATE ROLE billing_reconcile_fixture NOLOGIN IN ROLE neumae_billing_reconciler;
SQL
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < "$root/infrastructure/backend/cloud-billing-grants.sql"
"${compose[@]}" exec -T cloud-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d cloud < scripts/cloud-billing-smoke.sql
# Different databases with the same migration version must not be interchangeable.
if NEUMAE_FOUNDATION_MIGRATION_DATABASE_URL="$NEUMAE_CLOUD_MIGRATION_DATABASE_URL" target/debug/neumae-foundation-api --migrate; then
  echo "Cross-surface migration was unexpectedly accepted" >&2
  exit 1
fi
PORT=18080 target/debug/neumae-foundation-api & pids+=("$!")
PORT=18081 target/debug/neumae-cloud-api & pids+=("$!")
NEUMAE_FOUNDATION_DATABASE_URL="$NEUMAE_CLOUD_DATABASE_URL" PORT=18082 target/debug/neumae-foundation-api & pids+=("$!")
python - <<'PY'
import json,time,urllib.request,urllib.error
def get(port,path):
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}{path}', timeout=12) as res:
            return res.status,json.load(res)
    except urllib.error.HTTPError as e:
        return e.code,json.load(e)
def wait_ready(port,service):
    for _ in range(60):
        try:
            code,body=get(port,'/health/ready')
            if code == 200:
                assert body['service']==service
                assert body['checks']==dict(database='ready',broker='ready',cache='ready')
                return
        except (OSError,TimeoutError): pass
        time.sleep(2)
    raise AssertionError(f'{service} never became ready')
for port,service in [(18080,'foundation'),(18081,'cloud')]:
    wait_ready(port,service)
    code,body=get(port,'/health/live')
    assert code==200 and body==dict(service=service,status='alive')
    code,body=get(port,'/api/v1/openapi.json')
    assert code==200 and body['openapi']=='3.1.0'
code,body=get(18082,'/health/ready')
assert code==503 and body['checks']['database']=='unavailable'
PY
# Real OIDC login using the disposable provider and verified test account.
identity_dir="$(mktemp -d)"
NEUMAE_BE02_SEED_TEST_USER=true python3 scripts/local-auth-env.py "$identity_dir"
set -a
source "$identity_dir/identity.env"
set +a
"${identity_compose[@]}" --env-file "$identity_dir/identity.env" up -d
NEUMAE_LABS_AUTH_ENABLED=true PORT=18083 target/debug/neumae-foundation-api & pids+=("$!")
PORT=18084 target/debug/neumae-cloud-api & pids+=("$!")
# Serve the actual Next.js account proxies, not a synthetic callback rewrite.
# Do not pass provider or database credentials to either frontend process.
for spec in foundation:3000:18083 cloud:3001:18084; do
  IFS=: read -r surface port api_port <<<"$spec"
  (
    cd "$root/apps/$surface"
    exec env -i PATH="$PATH" HOME="$HOME" \
      NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE=connected NEXT_PUBLIC_NEUMAE_REGISTRATION_ENABLED=true \
      NEUMAE_ACCOUNT_MODE=connected NEUMAE_ACCOUNT_API_URL="http://127.0.0.1:$api_port" \
      node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port "$port"
  ) & pids+=("$!")
done
node scripts/oidc-smoke.mjs
node scripts/lab-oidc-smoke.mjs
python3 scripts/labs-release-smoke.py --foundation http://127.0.0.1:18083 --cloud http://127.0.0.1:18084
node scripts/artifact-browser-smoke.mjs
# OPS-02: restore a real logical backup into a second disposable database.
# No external database, persistent backup, production object data or Cloud restore.
restore_db=foundation_restore_ci
"${compose[@]}" exec -T foundation-db createdb -U neumae_bootstrap "$restore_db"
"${compose[@]}" exec -T foundation-db pg_dump -U neumae_bootstrap -d foundation -Fc |
  "${compose[@]}" exec -T foundation-db pg_restore -U neumae_bootstrap -d "$restore_db" --exit-on-error
snapshot_sql="SELECT concat_ws(':',
  (SELECT count(*) FROM lab_records),
  (SELECT count(*) FROM lab_private_artifacts),
  (SELECT count(*) FROM lab_private_artifacts WHERE state='revoked'),
  (SELECT coalesce(sum(reserved_bytes),0) FROM lab_artifact_reservations),
  (SELECT coalesce(sum(reserved_versions),0) FROM lab_artifact_reservations),
  (SELECT max(version) FROM _sqlx_migrations WHERE success))"
before_restore=$("${compose[@]}" exec -T foundation-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d foundation -Atc "$snapshot_sql")
after_restore=$("${compose[@]}" exec -T foundation-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d "$restore_db" -Atc "$snapshot_sql")
[[ "$before_restore" == "$after_restore" ]]
# Restored policies still hide all private manifests from unscoped runtime access.
restored_visible=$("${compose[@]}" exec -T foundation-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d "$restore_db" -Atq -c "SET ROLE neumae_runtime; SELECT count(*) FROM lab_private_artifacts")
[[ "$restored_visible" == "0" ]]
if "${compose[@]}" exec -T foundation-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d "$restore_db" -c "SET ROLE neumae_runtime; SELECT reserved_bytes FROM lab_artifact_reservations"; then
  echo "Restored runtime unexpectedly has reservation-table access" >&2
  exit 1
fi
"${compose[@]}" exec -T foundation-db psql -v ON_ERROR_STOP=1 -U neumae_bootstrap -d "$restore_db" -Atc "SELECT count(*) FROM pg_catalog.pg_trigger WHERE tgname IN ('execution_contributor_cap','lab_artifact_terminal_lifecycle') AND tgenabled='O'" | grep -qx 2
"${compose[@]}" exec -T foundation-db dropdb -U neumae_bootstrap "$restore_db"
echo "Disposable Foundation backup and restore gate passed"
# The runtime login must not be able to mutate platform metadata.
if "${compose[@]}" exec -T -e PGPASSWORD="$FOUNDATION_APP_PASSWORD" foundation-db psql -v ON_ERROR_STOP=1 -h 127.0.0.1 -U neumae_app -d foundation -c "UPDATE neumae_platform_meta SET service='foundation'"; then
  echo "Runtime login unexpectedly has write access" >&2
  exit 1
fi
"${compose[@]}" stop foundation-cache
python - <<'PY'
import urllib.request,urllib.error,json
with urllib.request.urlopen('http://127.0.0.1:18080/health/live') as res:
    assert res.status==200
try:
    urllib.request.urlopen('http://127.0.0.1:18080/health/ready', timeout=12)
except urllib.error.HTTPError as e:
    assert e.code==503 and json.load(e)['checks']['cache']=='unavailable'
else:
    raise AssertionError('Foundation ready despite cache outage')
with urllib.request.urlopen('http://127.0.0.1:18081/health/ready',timeout=12) as res:
    assert res.status==200
PY
