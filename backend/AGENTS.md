# Backend engineering rules (BE-01 onward)

Respect the root engineering standard and approved Foundation/Cloud boundary. The backend is now an approved implementation phase; model, research and deployment preview data is still not live.

- Shared domain and application code must not depend on Axum, SQLx, RabbitMQ or Dragonfly. Adapter dependencies point inward; binaries compose the service.
- Foundation and Cloud have independent persistent storage, migration histories, credentials and runtime identity. No cross-surface direct database access in application code.
- Keep PostgreSQL authoritative. RabbitMQ is event transport and Dragonfly is ephemeral cache, not identity, entitlement or financial truth.
- Never trust client tenant identifiers, frontend roles, or unverified identity claims. BE-02 account and tenant operations are live only in explicitly enabled connected mode; enforce identity and scope in the Rust API and PostgreSQL.
- OpenAPI is the versioned boundary; regenerate cross-language contracts and test failures as well as successful responses.
- No automatic migration at API start. Separate migration credentials and execution. Never log connection URLs, credentials, raw private payloads or internal errors.
- Use clear domain language and explicit ownership. Avoid new services, queues, generic abstractions or dependencies without a real use case.
- Run locked Rust checks and integration tests before merge; preserve the existing frontend gates.
- AI runtimes are a separate execution plane: shared immutable image layers are allowed, shared processes, kernels, mutable cache, writable workspace volumes, secrets or GPU contexts across executions are not. Treat contributor/customer code and model artifacts as untrusted. No API-to-container-engine access. Never enable external execution until hardened isolation, aggregate tenant quotas, admission, cancellation, scoped artifact access and failure-containment tests pass for the actual provider.
