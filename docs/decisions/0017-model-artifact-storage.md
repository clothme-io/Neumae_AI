# ADR 0017 — Foundation model artifact storage (BE-06)

Status: implementation pending founder review and provider validation.

Foundation model releases may contain a single Safetensors or GGUF artifact up to 32 GiB, with immutable candidate checksum and size. Multi-file manifests remain unavailable for verified release until shard-level validation is implemented. This is byte integrity, not model correctness, license clearance, safety or scientific evaluation; existing independent approvals still apply.

## Storage and lifecycle

- Private S3-compatible path-style storage, Foundation credentials only. No public bucket, browser credentials, arbitrary object key input, or Cloud database access.
- Separate 4 MiB immutable indexed chunk objects, with final chunk sized by the recorded manifest. Conditional PUT and same-byte replay avoid overwriting data even after interruption between object storage and DB commit. PostgreSQL tracks accepted bytes, author scope and per-chunk hash. No object is downloadable before verification.
- A leased asynchronous verifier rereads all bytes, validates each chunk and full SHA-256, and records verified/failed state. Temporary storage errors allow retry; a corrupted or mismatched immutable version needs replacement. Five-minute lease recovers interrupted workers, including restarts; a revoked/expired author session interrupts verification. The user can refresh and retry when the lease expires. No long transaction while reading the whole model.
- Submission and publication require verified state in Rust and a database trigger. Previously published metadata-only versions are not represented as downloadable. Anonymous access requires a verified published projection; authorized Foundation roles can access verified private candidates. Withdrawal prevents new anonymous chunk requests, not retrieval of copies already downloaded.
- Browser upload resumes from the server-owned next-chunk checkpoint; final server verification detects an incorrect selected file; no persistent browser secrets or entire model in memory. Browser download writes chunks to disk with per-chunk checksum on supporting browsers. CLI downloads and resumes on other clients, independently checking the entire SHA-256 before exposing the completed file.

## Operational setup (not deployed by this change)

Set all or none of `NEUMAE_FOUNDATION_ARTIFACT_ENDPOINT`, `NEUMAE_FOUNDATION_ARTIFACT_BUCKET`, `NEUMAE_FOUNDATION_ARTIFACT_REGION`, `NEUMAE_FOUNDATION_ARTIFACT_ACCESS_KEY_ID`, `NEUMAE_FOUNDATION_ARTIFACT_SECRET_ACCESS_KEY` on the Foundation API only. HTTPS except loopback dev. Use a private dedicated bucket and narrowly scoped read/conditional-write credentials. Partial configuration fails startup. Missing configuration disables artifact operations. No resources or credentials are created by this PR.

Before launch, validate the chosen provider's SigV4 and conditional writes, network throughput and proxy body limit, lifecycle/cleanup of orphan chunks, global storage budgets and rate limits, public download bandwidth and abuse controls, backup/recovery and multi-replica worker supervision. The 32 GiB single-file cap is an initial engineering limit, not a model architecture decision. Future native multipart/sharded releases and durable queue-driven autonomous verification are separate work. No training, inference, compensation, or live release is enabled by this ADR.
