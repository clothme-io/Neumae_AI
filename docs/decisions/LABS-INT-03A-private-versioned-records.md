# LABS-INT-03A — Private dataset samples and research notes

## Decision

Use the existing Labs account audience and Foundation workspace store for a bounded development pilot. Approved contributors with a current tenant membership and an explicit Labs workspace grant may read records in that workspace. Dataset writers require a contributor role; research notes additionally require the separately granted research authorization. Viewers cannot write; billing-only roles cannot read. No public directory, cross-workspace sharing or release operation is added.

The API persists the first version atomically, then appends immutable versions using an expected revision and a random request ID. Reusing a request ID with the same author and payload is an exact retry; changing the payload or submitting a stale revision is a conflict. A tenant transaction lock serializes quota and version checks with other tenancy mutations. Each content version has server-computed SHA-256 and byte count. List responses contain metadata only; content requires explicit scoped version retrieval. Row-level policies enforce the Labs audience and current membership independently of the HTTP route. The runtime database role cannot update or delete stored versions.

Pilot limits per workspace and record kind: 50 records, 20 versions per record, 200 versions total, 8 KiB UTF-8 per version and existing 16 KiB JSON transport limit. Only authorized, non-sensitive samples and notes should be uploaded; content is never evaluated or imported into a model. Source/permission notes are recorded but are not a legal or scientific verification. Version history is not a validated experiment, model artifact, training corpus or independent evaluation.

## Gates and rollback

Apply Foundation migration 0011 using the separate migration login before enabling the corresponding Lab UI. No new service, provider, secret or Cloud migration is required. The Foundation and Cloud application routers do not expose these record routes. Introduce bulk object storage, upload verification, retention/deletion controls and data governance before accepting sensitive or large contributor datasets. The small pilot stores text in the existing access-controlled Foundation PostgreSQL database; it does not claim application-layer encryption. Do not use a real contributor's personal data in tests.

The integration suite exercises real disposable DB roles, cross-audience replay, unauthorized/revoked research entitlement, cross-workspace access, version retry, stale update, original content and direct SQL policy/immutability checks. Run locked Rust, format, contract, full disposable CI and live authenticated pilot verification before deployment. No provider operations, arbitrary Python, GPU, budget allocation, independent evaluation, or release authority are enabled.
