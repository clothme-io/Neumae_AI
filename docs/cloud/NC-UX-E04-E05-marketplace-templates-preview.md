# NC-UX-E.04 and E.05 — Provider marketplace and templates

## E.04 — Marketplace

The Cloud workspace and project navigation expose a provider marketplace. Simple mode asks for resource, region and monthly USD budget preference. Advanced mode allows provider search, choosing a preference and comparing up to three candidates from the existing provider-preference vocabulary. Candidates are not verified integrations or partners; price, capacity, workload and region eligibility, and terms are unavailable. No provider is ranked or represented as purchasable.

A scoped, in-memory handoff transfers only validated preferences to the existing infrastructure configuration wizard. The URL contains a temporary opaque token, not budget data. A mismatched project, environment, resource or expired token fails closed. Workspace switching and refresh invalidate the preview; the wizard still requires the normal configuration and review steps.

## E.05 — Templates

Six built-in, versioned recipes cover application, database/backups, private serving, training, background jobs and GPU compute. A project and environment are required before saving. Each recipe creates only locally validated service plans, with dependencies referring to newly created services in the same environment. Creation is atomic and records the recipe version and instance ID. Monthly budgets are divided evenly in integer cents; separately entered training job preferences are never counted as monthly allocation. These allocations are not provider estimates or enforced limits.

The public template discovery page links to the Cloud workspace catalog. Saving one recipe is one action, but does not deploy anything, authorize payment, start training, create credentials, connect providers, or publish contributor submissions. A future backend integration must resolve quotes and capabilities, template version validation, authorization and attribution, dependency orchestration, idempotency, admission and spend checks, and contributor review/security before enabling real deployment. No backend or shared contracts are changed by this phase.
