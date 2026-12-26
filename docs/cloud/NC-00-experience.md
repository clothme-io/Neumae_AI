# NC-00 — Cloud experience and interaction specification

Status: founder-approved goal-first product direction; screen designs are illustrative until reviewed and implemented. See [architecture and commercial framework](./NC-00-architecture-and-commercial-framework.md) and [frontend standard](../../Neumae-Frontend-Engineering-Standard.md).

## Principles

- Ask what a customer wants to accomplish, not what infrastructure to buy. Plain language first, technical explanation available on demand. No DevOps or cloud expertise required to complete routine service creation.
- Simple and advanced presentations operate on the same resources, authorization, quote, billing and operation state. No duplicate data or separate security paths.
- Use existing Neumae brand and tokens (light/dark/system), shared accessible components, responsive layout, 4px scale and approved negative space. Preserve public Foundation and Cloud marketing surfaces. No decorative badges/filler text, no mock controls in connected mode. Respect keyboard focus, contrast, reduced motion, error announcements, mobile and high zoom.
- No hidden charges or implied live models/compute. Preview fixtures are clearly marked and cost examples never real prices. Connected account mode shows only real account and enabled service scopes; unimplemented features are omitted or explicitly unavailable with useful next steps.
- One primary action per step; do not require every advanced configuration. Defaults must be explained, editable and backend validated. Do not silently relax residency, budget, security, model compatibility or user constraints.

## 1. Route and composition plan

Existing src/modules/cloud/features/cloud-home.tsx is a preview home (usePreview). apps/cloud/src/components/workspace-shell.tsx has preview projects/templates navigation. apps/cloud/src/app/templates/page.tsx is public planned template catalogue. BE-02 connected layout currently returns ConnectedWorkspace without route children; connected component displays verified workspace account placeholder. Introduce a reviewed shared authenticated workspace composition seam exposing resolved workspace and role to app-owned product routes; no import of commercial modules into packages/account or Foundation. Preserve account routes, onboarding, membership management and explicit connected flag. Proposed route patterns (review before coding):

- /workspaces/[workspaceId]/cloud -> goal-first Home
- /workspaces/[workspaceId]/cloud/projects -> project list
- /workspaces/[workspaceId]/cloud/projects/[projectId] -> project overview, environments, services
- /workspaces/[workspaceId]/cloud/create/[goal] -> focused wizard
- /workspaces/[workspaceId]/cloud/services/[serviceId] -> service detail
- /workspaces/[workspaceId]/cloud/deployments/[operationId] -> operation status and recovery
- /workspaces/[workspaceId]/cloud/templates -> scoped template catalogue
- /workspaces/[workspaceId]/cloud/usage -> usage and budgets
- /workspaces/[workspaceId]/cloud/billing -> quote/invoice/payment and credits (billing authorization)
- /workspaces/[workspaceId]/cloud/settings -> project/workspace configuration links.
  Existing /cloud and legacy preview links maintain explicit mode-aware continuity; no broken links or route loops. Actual URL and module names are proposed. Shared shell resolves authenticated account scope, no trust in URL workspace IDs. App's server-only BFF allowlists operational paths and delegates verification to Rust. Keep pages composed via module public entrypoints, preview/HTTP repositories separate with composition root, generated versioned DTOs, no duplicated financial truth in TS. Server components by default; client islands for forms and progress. Tenant-scoped queries and cache keys reset when account/workspace changes; no private secrets in URL or browser persistence.

## 2. Home — Simple mode (default)

Top bar: Neumae identity, workspace switcher, permitted current usage/budget summary (only if metered), optional account/settings. Sidebar: Home, Projects, Services, Templates, Usage, Billing, Settings; show navigation only according to role/capability. Advanced mode toggle/presentation preference. Main: heading “What would you like to do?” and concise copy “Build, train and deploy without the complexity.” Generous top whitespace, then action grid: Train a model, Serve a model, Deploy an application, Create a database, Create storage, Create a cache, Set up monitoring, Create a server. On wide desktop 4 x 2; tablet 2 columns; mobile one/two as appropriate. Cards are real links/actions when supported, not inert click targets. Only enabled offerings activate in connected mode. Below, projects list/empty state with one clear creation action. First-time user sees no synthetic usage or production-ready claims. Returning user sees real project/status/cost only when authorized. Advanced mode groups compute, networking, storage, managed services, training/serving with full configuration fields; uses same project and service identifiers.

## 3. Shared creation pattern

1. Goal and context: choose existing/new project and environment, expected workload, desired region/data residency and privacy. Simple defaults and helper copy, advanced details expandable.
2. Requirements: workload-specific inputs; validate compatibility server-side. Keep unsaved local draft free of secrets; if saving remote draft, scope it.
3. Recommendation: deterministic backend evaluation returns eligible service/profile/region, cost drivers, performance trade-offs, exact constraints and alternatives; no eligible option includes next safe action without silently changing constraints. Display provider/material residency terms when meaningful.
4. Quote review: actual versioned quote, expiration, one-time and ongoing line items, currency, history/renewal conditions, estimated/guaranteed cost and minimum commitment, maximum authorized exposure, what remains billable after stopping, budget enforcement limits. User can change inputs or decline. Re-quote if expired/changed.
5. Approve and deploy: explicit button with price/commitment, verified permissions, sufficient reservation, step-up where required, backend idempotency. Do not dispatch paid mutations on page load or selection change. Disable repeat submissions while allowing resume/refetch. No promise of instantly successful resource.
6. Progress: authoritative operation timeline with real events; queued, provisioning, configuring, verifying, running, failed/unknown/recovering, cancellation pending. Request cancellation if supported; explain remaining charges. Retry only via safe API and indicate unknown outcomes. Link to project/service upon confirmed success.
7. Manage: overview, health, settings, logs/metrics, cost and budget, connection instructions, secrets access controlled, backup/restore and lifecycle actions. Deletion dialogue names service, dependencies, irreversible data/backup implications, residual charges, requires explicit confirmation.

## 4. Goal-specific screens and defaults

| Goal          | Beginner inputs                                                                                                      | Advanced optional details                                                             | Required service result                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Train a model | base model from supported catalogue, authorized dataset, task, preference efficient/balanced/fastest, maximum budget | method, batch and learning settings, hardware topology, checkpoint schedule           | bounded job with estimate, progress, checkpoints, evaluation and artifacts only when actually available |
| Serve a model | approved model/version or import, expected traffic, privacy/access, latency needs, budget                            | instance count, scaling limits, image/runtime, endpoint auth, concurrency and network | endpoint only after health and auth verification; rate/compute/egress terms                             |
| Deploy app    | authorized source/container, app name, environment, traffic/region, budget                                           | build variables, networking, scaling, runtime, health probes                          | application URL after readiness; secret entry never in logs or URL                                      |
| Database      | PostgreSQL initially, dev/production/business-critical workload, region, backups                                     | version, CPU/RAM/storage, replication, backup window, network                         | private connection instructions, credential reveal/rotate authorization, backup/restore status          |
| Storage       | file/data type, capacity, region, privacy, retention                                                                 | bucket/policy, lifecycle, replication, encryption options                             | scoped endpoint/bucket, use/access/egress estimate, access policy                                       |
| Cache         | workload and memory estimate, region and persistence needs                                                           | engine/version, eviction, auth, TTL/HA                                                | private endpoint, capacity and durability limitations                                                   |
| Monitoring    | select services and metrics/logs/traces needs, retention and budget                                                  | ingestion limits, sampling, alert channels, redaction                                 | accessible logs, metrics and traces only when collected; cost and data retention                        |
| Server        | workload, OS, region, performance and budget                                                                         | vCPU, memory, GPU, disk, SSH keys, provider, VPC, IPv4                                | real server status, secure connection instructions; stop vs terminate billing clearly explained         |

Never hardcode a base model name; canonical registry/brand controls visibility. Support fine-tuning as initial bounded training; clarify when budget or method cannot satisfy full pretraining. No “AI” capable of secretly deploying resources without user approval. Customer-owned hardware path should distinguish compute operating cost and Neumae service fee; location/data sovereignty not guessed.

## 5. Projects, services and templates

Project page: title and environment switcher, clear health derived from service statuses, total actual/projected cost distinguished, budget warning, list or topology of dependency links. Each service has name/type/state/region/actual incurred cost/next action if available. Empty state “Create a service”. Service details tabs Overview, Usage & cost, Settings, Logs/metrics and Backups only as relevant; avoid extra headings/empty tabs. Deleting project must report impacted services, data and commitments first; never cascade supplier obligations silently.
Templates catalogue: reusable versioned recipes (web app + PostgreSQL/cache, AI API + storage/telemetry, research workspace, private living model). Preview template includes services, compatibility/regions, licensing/author if real, required inputs and estimated/actual quote. Deploy requires whole approved plan and budget; partial failure recovery explained. Contributor publishing subject to review and security validation.

## 6. Usage, billing and admin screens

Usage page: real current period usage, data freshness/as-of and projected vs posted charges; graph by service and time, filters project/meter, link details. Budget controls distinguish alerts, block new work and supported stop policy; show commitment/residual exposure and warnings for unenforceable hard caps. Billing page: authorized account balance/credit reservations, invoices, payment settings, quotes, current period, rate version, currency, taxes where known. No provider cost disclosure unless policy permits. Payment/credit changes separate explicit action; don't send card info to Neumae UI/API. Empty/unavailable/partial state never show $0 if data unknown. Invoice review and dispute path. Internal operator tools and profit diagnostics separately gated, not in customer navigation.

## 7. Accessibility and validation gates

- Existing tokens and shared UI, responsive 4/2/1 layouts, good focus order, screen reader labels, role-based controls, light/dark/system and reduced motion. Keep spacious hierarchy and use no fake enabled controls.
- Every request handles loading, empty, denied, error/retry, partial/degraded, quota/budget exhausted, pending and success. Cost and progress have accessible text, not color alone.
- Preview fixtures explicit, deterministic and isolated; connected mode only real authorized data and eligible actions. No state leakage after tenant/account switches; server enforces all rules incl. malicious query mutation.
- Test simple and advanced presentation parity; direct route access without membership fails; all paid mutations require accepted quote and idempotency; quote expires/refetch, settings changed, repeated clicks, slow/offline requests, cancellation and ambiguous provider results; unknown usage not displayed as zero.
- Backend contract golden fixtures and error mappings; Playwright on both app modes where enabled across themes and desktop/tablet/mobile; keyboard and manual screen reader checks; test Foundation unaffected.
- Proposed usability acceptance: observe at least 5 non-cloud-expert participants attempt selected creation task, explain estimated and residual charges, approve/decline, and locate stop/delete/billing; target at least 4/5 completing without coaching before paid pilot; document issues rather than claim proof from mockup. Validate with real users before broad release.

## 8. Design sequence

UX-A home/sidebar and connected composition (NC-01); UX-B goal wizard and recommendation (NC-03); UX-C quote/budget and progress (NC-04/05); UX-D real VPS/container (NC-07); UX-E database/storage/cache (NC-08); UX-F billing (NC-09); UX-G training/serving (NC-10); UX-H telemetry/templates (NC-11/12); UX-I assistant (NC-14). Parallel design previews are explicitly marked and don't activate functionality. Public pages and approved Foundation whitespace remain unchanged. Each implementation PR includes screens, use-case states, tests, contract and limitations.
