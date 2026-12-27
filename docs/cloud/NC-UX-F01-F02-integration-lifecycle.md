# NC-UX-F.01–F.02 — Cloud integration readiness and lifecycle

## F.01: Typed frontend boundary

The approved platform OpenAPI v1 contract currently exposes health, account, contributor and model registry operations, not Cloud project/service/deployment operations. The concurrent BE-07/BE-RT branch introduces runtime profiles, not Cloud deployment authorization. Do not fabricate endpoints or send preview state to the backend. Preserve the connected account workspace entry (it bypasses preview content entirely).

The local `CloudPreviewRepository` port accepts a typed scope (identity, tenant, workspace), immutable snapshot, and discriminated command/result. The injected in-memory adapter implements all existing project, budget, marketplace, template, AI and infrastructure plan actions; no network, durable data, billing, or actual provisioning. Scope mismatch fails closed. The composition root provides the adapter only in preview; scope change remounts with an empty snapshot. Event-only dispatch preserves ordered local state when React batches updates. The local port is not a generated wire contract; when backend operations are approved, introduce a separate asynchronous adapter with runtime validation, scoped authorization and cancellation, no-store, stable error envelopes, idempotency and request correlation.

## F.02: Deployment lifecycle

The deployments route provides project/environment/service filtering and links back to plan details. Local activity is explicitly labeled as planning history; service plans are not queued jobs. Live deployments, status and logs are unavailable. Example lifecycle is opt-in, separate from real and preview project records: successful training, provisioning failure, cancellation. State transitions and terminal states are explicit. Step counts are fictional, not estimated job percentages or elapsed time. Changing filters/workspace resets the example, and no execution or payment is authorized.

Future integration gates: versioned authorized job list/detail, status/event ordering, operation timestamps/progress meaning, error redaction, scoped polling or SSE, cancellation semantics, retries/idempotency, backend permissions and quotas. No backend, shared contracts, or other application changes in this phase.
