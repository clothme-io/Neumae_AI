# ADR 0012 — Rust backend foundation

Status: implemented for review in BE-01A–F; production launch not authorized.

- Keep a monorepo with separate Foundation and Cloud API deployables and a small shared platform crate. Separate database, broker and cache credentials; separate migration histories. The platform identity marker prevents accidental cross-surface database use. This is not tenant isolation yet.
- Axum/Tokio, SQLx/PostgreSQL, RabbitMQ and Dragonfly (Redis protocol). PostgreSQL is authoritative; neither cache nor broker is an entitlement or financial ledger. No actual background jobs until there is a bounded use case.
- Explicit standalone diagnostics mode is live but never ready. Connected mode requires every dependency. Readiness is bounded, reports only status and validates the database surface identity. Liveness is independent of dependencies.
- Operational OpenAPI v1 is the canonical HTTP contract. Generated TypeScript DTOs do not replace preview feature contracts or enable live frontend data.
- Migrations execute separately using a privileged credential and grant the runtime role only SELECT on platform metadata. Development and CI roles are disposable. No production infrastructure or credentials are provisioned.
- Use Docker and Railway for development deployment; preserve portability to Kubernetes on DigitalOcean and Crossplane. No provider-specific control plane, cluster or paid resources in BE-01. Choose and pin production infrastructure versions/digests through review.
- Python/PyTorch remains the future model-training plane. ReadySet requires measured query demand; actual worker/job dispatch, tenant resolution, identity provider, account persistence, billing and model execution remain pending later approved phases.
