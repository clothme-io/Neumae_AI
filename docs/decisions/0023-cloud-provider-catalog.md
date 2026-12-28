# ADR 0023 — Read-only Cloud provider capability and catalog registry

Status: implemented in review; live provider verification pending.

## Scope and decisions

- NC-BE-B is a Cloud-only observed catalog, not a deployment adapter. No credentials are introduced into either API server, customer workspace, or frontend. No resource creation, quote, markup, currency conversion, charge, live GPU execution or migration to a new hosting platform.
- The initial registry matches the six named provider preferences in NC-BE-A. DigitalOcean supports CPU and GPU size observations. Hetzner supports CPU server type and volume unit rates. Runpod, OVHcloud, Vultr and Hostinger are explicitly not integrated. GPU listings do not imply a GPU is available to train on.
- Sources: DigitalOcean [Sizes API](https://docs.digitalocean.com/reference/api/reference/sizes/) (read-only `sizes:read`, `regions:read`); Hetzner [Cloud API](https://docs.hetzner.cloud/reference/cloud), server types and pricing (dedicated read-only token). DigitalOcean prices are USD; Hetzner uses the operator project's currency and net prices. Published observations may be account-specific, exclude add-ons/taxes and are not guaranteed availability or total cost. Storage unit rates from Hetzner have no regional capacity signal. Standalone DigitalOcean volumes and Runpod-specific GPU inventory are pending adapters.
- Exact decimal strings are retained without binary floating point arithmetic; empty values denote unavailable/not-applicable fields. Provider-native capacity units remain explicit. A listed offer means catalog listing only, not stock, allocation, a reservation or guaranteed deployment. A deprecated Hetzner location is conservatively unavailable.
- Refresh pulls bounded paginated GET requests from fixed HTTPS hosts, disallows redirects, verifies database surface and dedicated import permission, and serializes each provider refresh. Incomplete/invalid/failed imports retain the old snapshot. A 24-hour freshness threshold is an initial operational decision, not a supplier SLA. An empty or stale catalog must never be replaced by synthetic offers in connected mode.
- Global catalog state is stored privately in the Cloud database; read APIs use the existing account, tenant and explicit workspace membership checks. The independent database importer role gets only platform identity and catalog replacement execution. The API role cannot update or directly read catalog tables. A provider snapshot is atomically replaced with a new UUID; paging beyond the first 100 results requires the snapshot UUID, and a replaced snapshot causes 409, requiring restart.
- Cloud UI agent integration: GET `/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/providers` and GET `.../cloud/providers/{provider}/offers?offset=100&snapshot={snapshot_id}`. Start with no query parameters. Use `next_offset` when nonempty. Display source currency and tax basis, timestamp, availability and billing unit; hide price when absent; block live capacity promises or checkout. These are the actual v1 contracts, not mock fixtures.

## Operator activation (separate from API deployment)

Apply the Cloud migration explicitly with existing migration credentials. As a database administrator, create a dedicated NOLOGIN group named `neumae_catalog_importer` and a separate minimally privileged LOGIN inheriting only that group. Run `infrastructure/backend/cloud-catalog-grants.sql` against **Cloud only**. The API, Foundation, runtime workers and browser must never receive these credentials.

Run the Cloud binary as an isolated operator task with `--refresh-cloud-catalog`, setting `NEUMAE_CLOUD_CATALOG_DATABASE_URL`, `NEUMAE_CLOUD_CATALOG_PROVIDER` to `digitalocean` or `hetzner`, and only the matching `NEUMAE_CLOUD_DIGITALOCEAN_CATALOG_TOKEN` or `NEUMAE_CLOUD_HETZNER_CATALOG_TOKEN` secret. No automatic refresh at startup and no background schedule until operational approval. Catalog GETs never trigger provider network requests.

Before live activation: validate provider API response formats with designated read-only accounts, check source price/scope and region mapping, verify no creation permissions, and exercise refresh/retry/staleness against the development Cloud database. CI uses constructed fixtures and a disposable PostgreSQL role test only. No live provider token was configured in this implementation.

## Follow-up

NC-BE-C: transparent resource quotes with exact arithmetic, default/minimum markup and separately approved configurable template margins, price expiry and budget admission. Hardened workload isolation and actual provider capacity/provisioning validation are independent gates.
