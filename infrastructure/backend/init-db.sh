#!/bin/sh
# Mounted into the official PostgreSQL image for disposable development/CI only.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=app_password="$POSTGRES_APP_PASSWORD" <<'SQL'
CREATE ROLE neumae_runtime NOLOGIN;
CREATE ROLE neumae_app LOGIN PASSWORD :'app_password';
GRANT neumae_runtime TO neumae_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO neumae_runtime;
SQL
