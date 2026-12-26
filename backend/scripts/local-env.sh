#!/usr/bin/env bash
# Outputs disposable local-only credentials. Redirect to a gitignored file with mode 0600.
set -euo pipefail
python3 - <<'PY'
import secrets
print("NEUMAE_RUNTIME_MODE=connected\nHOST=127.0.0.1\nPORT=8080\nNEUMAE_READINESS_TIMEOUT_MS=2000")
for service, db, broker, cache in [("foundation",15432,15672,16379),("cloud",25432,25672,26379)]:
    prefix = service.upper()
    migration, runtime, amqp, redis = [secrets.token_hex(24) for _ in range(4)]
    print(f"{prefix}_MIGRATION_PASSWORD={migration}")
    print(f"{prefix}_APP_PASSWORD={runtime}")
    print(f"{prefix}_BROKER_PASSWORD={amqp}")
    print(f"{prefix}_CACHE_PASSWORD={redis}")
    print(f"NEUMAE_{prefix}_DATABASE_URL=postgres://neumae_app:{runtime}@127.0.0.1:{db}/{service}")
    print(f"NEUMAE_{prefix}_MIGRATION_DATABASE_URL=postgres://neumae_bootstrap:{migration}@127.0.0.1:{db}/{service}")
    print(f"NEUMAE_{prefix}_AMQP_URL=amqp://{service}_local:{amqp}@127.0.0.1:{broker}/%2f")
    print(f"NEUMAE_{prefix}_CACHE_URL=redis://:{redis}@127.0.0.1:{cache}")
PY
