# NAI-UI-17A/B — AI application foundation and design-system handoff

## Run and review

- `pnpm dev:ai` — Next.js development preview at http://localhost:3002
- `pnpm build:ai` — independent production build
- `pnpm start:ai -- --port 3002` or `pnpm --filter @neumae/ai start --hostname 0.0.0.0 --port 3002` — production preview
- `pnpm check`, `pnpm build`, `pnpm test:e2e` — repository checks
- Existing shared frontend design tokens and theme control; AI capitalized wordmark and responsive Open Frontier landing.
- No production deployment, domain registration, service provisioning, publication, payment or financial transaction is performed.

## Routes

Public: `/`, `/models`, `/contribute`, `/shared-success`, `/docs`, `/login`, `/register`. Public models intentionally shows no published models, not a fixture registry. There are no real public model details to resolve until registry integration.

Workspace: `/workspace`, `/workspace/{studio}`, `/workspace/{studio}/{section}`, `/workspace/{studio}/{section}/{record}`. Section and record values are validated by the typed catalog. Every environment has stable routes for its tab design, example detail and explicit disconnected-state controls. Model names are generic example project identifiers. The catalog is presentation scaffolding, not a permanent backend schema. These are navigable layout and representative screen previews, not complete implementation of every approved scientific interaction.

Studios: models, research, weights, training, experiments, evaluation, datasets, compute, proposals, review, releases, contributors, rewards, documentation, settings.

## Shared Success (approved CR-06–08, CL-11)

- Pool = 5% of **positive approved annual consolidated commercial-group Eligible Distributable Surplus (EDS)**, not gross Cloud revenue or accounting profit. Foundation donations and restricted grants excluded.
- Reviewed cash/financial records after expenses, taxes, obligations, contractual compensation, essential capex, stage-appropriate reserves (6–18 months essential operating expenses) and approved reinvestment; no double deduction or dividend bypass.
- Verified eligible weighted points = current + 0.6 × prior year + 0.3 × two years prior. Older attribution retained. Individual share = pool × individual weighted points / total eligible cohort points. Example $250M EDS, 1300 / 1.3M points yields $12.5M pool and $12,500 illustrative allocation. Zero EDS yields zero pool; zero cohort is unresolved policy, never divide or distribute automatically.
- Assessment criteria: impact 40%, ecosystem value 20%, reproducibility/quality 15%, maintenance/community 15%, safety/security/reliability 10%.
- Separate pre-funded bounties, grants, fellowships; compute planning targets 5/20/50/200/500 monthly GPU hours by designation, not guaranteed. Core Maintainer is separate. Points not cash, equity or cryptocurrency.
- Educational calculator only; actual money is authoritative backend decimal/integer minor-unit computation. Operational scoring scale, eligibility, year boundaries, allocation/rounding and treatment of contested or unallocated points await approval. Annual published aggregate transparency reports and private statements, separate technical/financial/payable approvals, conflict recusal, appeals and immutable revisions.

## Backend integration gates

Reviewed main at `1f1c9e8dfcf59e0b5fb30bbafa46ed6f69c00798` including merged PR #37 (scientific review and runtime foundations) and PR #43 (Cloud lifecycle). No overlapping files; the runtime catalog does not provide execution.

| Environment                          | Existing or future dependency                                                                        | Next frontend integration                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Identity and tenancy                 | Account contract and verified AI host/client configuration                                           | Add scoped identity, explicit workspace grants and BFF allowlist                                             |
| Contributors                         | Foundation programme endpoints                                                                       | Replace fixtures with admitted/private profile, opt-in public directory, applications and authorized reviews |
| Model registry and artifacts         | Foundation model registry and verified artifact contracts                                            | Public projections only, no browser storage credentials; preserve independent review                         |
| Research, weights, training          | Definition-only runtime catalog (merged #37); isolated sessions, scheduler, model/dataset registries | Real editor/runtime state, data and configuration validation, logs, cancellation, authorized weight slices   |
| Experiments, evaluation and datasets | Evidence, dataset provenance, annotation, evaluation and result registries                           | Full workflow interactions and persisted evidence                                                            |
| Compute                              | Allocation, metering, quota, grants, scheduler                                                       | Scope-bound approved balances and hardware availability; no cross-tenant Cloud access                        |
| Proposals and review                 | Foundation proposal/review contract (merged #37; deployment not verified)                            | Immutable revisions, reviewer grants/recusal/reproduction, authoritative transitions                         |
| Releases                             | Model registry, artifact verification, evidence and integration gates                                | Compatibility, release candidates, model cards, decisions, publication/withdrawal                            |
| Rewards                              | Assessment/attribution, grants, points ledger, financial statements, appeals                         | Independently reviewed status with immutable ledger and separate financial authority                         |

No live endpoints are invented. Do not use Foundation or Cloud account cookies as AI credentials. Lack of a real service must show loading/empty/denied/unavailable error rather than an apparent successful simulation. Connected account mode elsewhere does not enable AI operations. Sensitive requests must be server-authorized, cache-scoped and no-store until proven safe.

## Deferred

Detailed operational slices in NAI-UI-17C–H can follow backend integration; the current private prototype remains the reference for the full approved UI interactions. A/B makes the new app shell and relevant pages available with illustrative records and non-operational controls; it is not a claim of full prototype interaction parity or product launch readiness. Keep Foundation legacy Labs working until parity, security review and founder approval. Do not enable real GPU jobs, publication or payments. No changes to backend services, existing Cloud/Foundation routes or their package implementations.
