# ADR NC-0001 — Cloud commercial control plane and task-oriented infrastructure

Status: founder-approved direction, documentation review pending; implementation and production gates remain separate. Date: 2026-12-26. Distinct NC identifier to avoid collision with the active BE ADR sequence.
See [NC-00 framework](../cloud/NC-00-architecture-and-commercial-framework.md), [UX spec](../cloud/NC-00-experience.md), [0010 Foundation/Cloud boundaries](0010-foundation-cloud-boundaries.md), [0013 identity/tenancy](0013-identity-tenancy.md), [root standard](../../Neumae-Frontend-Engineering-Standard.md).

## Context

BE-01 Rust platform foundation and BE-02 account/tenant isolation are merged in main at baseline f3efbb4e3986974b7cd8825eda137416cef3b485. Cloud preview has workspace/project/service placeholders and planned template catalogue; BE-02 connected account view intentionally replaces product children with a restricted account workspace. There is no operational catalogue, paid infrastructure, billing or model service. Neumae needs affordable, sustainable resource-based pricing and a goal-first cloud interface that requires no prior cloud/DevOps expertise, supporting partners first and owned infrastructure later.

## Decisions

1. Keep commercial Cloud bounded contexts in the existing Rust backend and existing Next.js Cloud app; no Go service or separate microservice fleet initially. Existing Foundation/Cloud isolation and BE-02 workspace grants remain mandatory. Shared account packages remain business-neutral. Introduce a verified connected workspace composition seam for Cloud screens; preserve existing account functions, public landing pages and preview separation.
2. PostgreSQL is authoritative for scopes, catalogue versions, quotes, budget reservations, operations, metering and ledger. RabbitMQ transport uses transactional outbox + replay-safe inbox/consumer; Dragonfly cache never financial truth or security authority. Keep migrations per surface and separate runtime/migration role; no migration at API start.
3. Use normalized provider catalogue and capability-specific ports. First fake adapter, then native API integration with one eligible offering. Add Crossplane for supported declarative management, OpenTofu only when justified; only one executor owns each resource. Lease infrastructure before buying servers, but no purchases approved by ADR. Provider contracts, resale rights, API capability and capacity are independent gates. Bound/rotate provider credentials; segregate platform dependencies from customer workloads; isolation threat model before public compute.
4. Price based on attributable direct cost plus configurable gross margin; publish transparent resource units and commitments. No mandatory subscription or duplicate token fee for dedicated compute; optional managed offerings separate. Fixed-point monetary calculation and immutable accepted quote/version, explicit currency/fees and residual obligations, rate changes governed by agreed terms. No stale/unapproved prices or supplier commercial secrets exposed. Exact decimal scale and tax/FX approach require further implementation ADR as needed.
5. Every paid provisioning must be explicitly approved and transactionally reserve authorized exposure; ledger append-only; late/duplicate usage reconciliation; fail closed; supported budget enforcement versus estimates/commitments disclosed. Provider creation with unknown outcomes enters reconciliation, never blind retry. Persistent-resource deletion and automatic budget stops require explicit policy and safe recovery. Payment sandbox before real money; actual accounting/tax/legal review and production commercial approval separate.
6. Customer goal-first UX simple mode by default. Advanced mode operates on same resource model, quotes and permissions. Design/use existing tokens, accessible states and responsive negative space; no fake connected data or functional controls for unavailable services. Authoritative quotes from Rust, not frontend estimates. Service recipes define lifecycle, compatibility, health, backup, retention, meter/cost and deletion behavior. Assistant later proposes explainable plans, never silently executes paid actions.
7. Contract-first implementation using existing OpenAPI v1 and generated TS; generator extension tested if needed. Separate preview DTOs; versioned APIs and typed errors reviewed with backend agent. No direct imports or access crossing Foundation/Cloud boundaries. Distinct NC milestone numbering; coordinate shared contract/migrations with BE agent.

## Alternatives considered

- Own a data centre before launch: rejected for initial phase due to capacity and operating risk; reconsider after measured demand, financing, utilization and feasibility.
- Resell unmodified third-party console or provider-specific UI: rejected because inconsistent workflows, pricing and security; normalization plus provider-specific capability flags.
- Separate pricing/provisioning/billing microservices immediately: rejected due to distributed consistency and operational complexity. Consider when measured isolation/availability/scale warrants it.
- Unbounded AI-driven provisioning: rejected initially; deterministic constraint filtering and scoring preserve control and explainability. Later assistant recommends and seeks approval.
- Browser authoritative budget and provider costs: rejected; Rust/PostgreSQL owns financial and authorization decisions.
- One generic cloud provider interface for all capabilities: rejected; separate narrow ports and explicit unsupported/unknown state.

## Consequences

Need first review NC-01 scoped project and environment APIs, role matrix and product-route composition; provider integration is not first. Versioned rates, reservations, recovery and reconciliation add engineering cost but prevent runaway spending and duplicate resources. May be fewer services at launch; prioritize bounded vertical slices. Commercial agreements and exact SLA/billing/tax, legal revenue treatment, production MFA/IdP, provider selection and workload isolation not resolved by ADR. No new dependencies, paid resources, migrations, API routes, CI claims, runtime changes or live deployment in NC-00.

## Validation and review

Use milestone acceptance matrix in NC-00. Validate negative tenant/permission cases, fixed-point calculations, concurrent budget reservations, duplicate/out-of-order meters, outbox/replay, unknown provider outcomes and teardown, provider invoices, user comprehension and both app modes before paid pilot. Maintain existing frontend and backend gates; no broad test bypass. Founder approval required for live resources, paid commercial launch and contracts. Keep current backend agent's BE work independent and review NC docs before new implementation.
