# Neumae frontend — Foundation and Cloud (UI-18)

A pnpm/Turborepo Next.js workspace. The root engineering standard and AGENTS.md are the instructions for contributors and coding agents.

## Run locally (macOS or Linux)

Prerequisites: Node.js 24 (or >=22.13), pnpm 11.25.0. Install pnpm if needed (`npm install -g pnpm@11.25.0`). From the project root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000 for Foundation and http://localhost:3001 for Cloud. Begin on either public landing page. Choose Create account, enter a fictional name and a new @example.test email, use the test password `demo-password` and verification code 123456, select a surface-specific onboarding path, and complete setup to enter the relevant product. Log in with a seeded test account to bypass onboarding: use alex@example.test (Personal), jordan@example.test, casey@example.test, riley@example.test, taylor@example.test, drew@example.test or morgan@example.test (Labs); all use the literal test password `demo-password`. Switch workspaces/products using the workspace picker or Add experience. Personal and family chat is scripted; Cloud and Enterprise have scoped empty dashboards and real local workspace controls, not deployment/model-management services. New demo accounts and changes are in memory only. Visit /labs/models for the public model registry with fictional data and searchable capabilities. Model records have version-specific cards, licensing, evaluation evidence and release-readiness views. Visit /labs/playground for scripted text/code examples (no inference); see docs/ui05-implementation.md. Open /sign-in to enter a seeded test email and password, /onboarding after signing in, or /workspaces to manage demo workspaces. Read docs/ui04-implementation.md for exact demo steps. Visit /components for the interactive design system workshop: Foundations, Inputs & Actions, Feedback & States, and Data & Overlays. Visit /contribute to explore the programme, /contribute/apply to submit a fictional application, and /labs/contributors to see your status and admitted contributor dashboard. Casey and Riley have explicit demo programme review grants; Jordan, Casey and Riley demonstrate data, engineering and research contributor profiles. Taylor and Drew demonstrate information requests and appeals. See docs/ui06-implementation.md. Visit /labs/research to browse fictional research, create scoped projects, collaborate on tasks and notes, and explore synthetic experiment review. See docs/ui07-implementation.md. Visit /labs/datasets for scoped dataset discovery, Knowledge Studio, bounded synthetic file import, independent review and immutable versions linked to research. See docs/ui08-implementation.md. Theme selection persists on this device. There is no production authentication, tenancy, inference, model release or infrastructure provisioning. Preview account and workspace changes are in memory only and reset on refresh, sign-out or identity change.

## Public community project (UI-15A/B, UI-17A–F)

The homepage presents the ambition: **Free, open-source, open-development, open-weight frontier AI. Developed with contribution from all of us.** The first planned model is named Oba in the canonical brand configuration, but the public experience calls it “Our first frontier language model” until the founder chooses to announce its name. The Models tab indicates development status and retains its status, release and governance sidebar. Roadmap and Improvements are temporarily hidden via the community section availability configuration, while their code and proposal explanation remain. Old public section links redirect to available overview pages. The Foundation ecosystem links show Labs and Cloud; Personal, Enterprise, Developer and Cloud are part of the separate commercial app. No production model or license has been released; weights, access and release terms remain pending. The stated ambition does not imply unlimited free hosted compute.

## Labs contributor review

From the landing page, select Log in and enter the matching @example.test email and test password for one of these fictional identities:

- Jordan Lee — data and knowledge contributions, no coding required. Explore eligible datasets and track scoped contributions.
- Casey Chen — engineering, model efficiency and collaboration opportunities.
- Riley Park — research, model evaluation and assigned review work.
- Taylor Reed and Drew Kim — applicant access; admitted dashboard records remain unavailable.

The contributor dashboard uses the existing research and dataset preview providers to show scoped projects and requests, research experiments and assigned reviews, or data contributions and approved changes depending on the selected discipline. Recommendations use the active workspace and admitted disciplines. Multi-disciplinary contributors can change their selected opportunity track without changing authorization. Links lead to existing functioning UI-only workflows. Compute, formal governance decisions and funded recognition or payouts are not connected.

The public registry and model detail pages also lead directly to the founding contributor programme, including data-only application entry. No new model, dataset, admission or payment is real.

## Quality checks

```sh
pnpm check
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

For an already installed system Chromium, pass `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium` when running tests. This is optional; normal Playwright installations use their managed browser.

## Repository

- AGENTS.md: mandatory working instructions.
- Neumae-Frontend-Engineering-Standard.md: founder-endorsed architecture and proposed additional decisions.
- docs/decisions/: architecture decisions.
- apps/foundation/: Foundation public project, Labs and contributor workflows.
- apps/cloud/: Cloud commercial landing, Personal, Enterprise, Developer, projects and templates.
- packages/account/: shared identity, onboarding, tenancy and private workspace chrome; independently scoped preview composition.
- packages/brand, contracts, config, tokens, ui: shared foundation. Future package/domain directories will be added when used, not prepopulated with empty layers.
- scripts/check-architecture.mjs: initial dependency direction checks.
- tests/e2e/: browser smoke and interaction checks.

## Next increment

The founder-approved public entry and model release journeys form the baseline. UI-11 refines the admitted contributor experience without changing the programme's decision rules or workspace access policies. UI-12 adds the browser research walkthrough; UI-13 connects structured improvement proposals and independent scientific review to the existing research and dataset previews. UI-14 adds a scoped release candidate dossier, integrated comparison exercises and separate simulated release review. Official technical decisions, real integrated testing and release authorization remain pending. Integrate Rust only after UI/API contract review.

The symbol is the supplied raster artwork, not a reinterpreted monogram. The revised wordmark is a raster reference, not a final vector master. The UI uses CSS theme treatment; Geist Sans and Mono are the provisional interface fonts, and polished vector assets remain pending. No external AI or cloud service is contacted.

### Browser research walkthrough (UI-12)

Log in with Casey, choose **Continue browser experiment**, or open Efficient inference → Experiments → Browser evaluation walkthrough. Review the pinned baseline, dataset metadata and criteria, inspect scripted notebook cells and illustrative parameter statistics, and run, cancel, interrupt or retry a local synthetic walkthrough. Successful runs expose invented comparison scores and a selectable reproducibility summary; they do not submit evidence, access weights, train models, allocate GPU capacity or incur charges. Reviewer and data-contributor views are read-only for the walkthrough, and existing research authorization and evidence workflows are unchanged. Notes and run history reset when leaving the scoped workspace.

### Improvement proposals and scientific review (UI-13)

From the landing page, log in as Casey for authoring or Riley for independent review. Open **Improvement proposals** from the Labs sidebar; explore the directory, My proposals, and the Scientific review queue. Casey can open the baseline experiment and create a proposal with its scoped evidence reference, revise the draft and request technical triage. Signed-in personal workspaces may also submit standalone concepts; project-linked proposals require access to the project. Published dataset version metadata can be referenced through the dataset page.

Riley can inspect NIP-0001 from the scientific review queue. Its technical recommendation is unavailable until the linked fictional recorded experiment is independently validated; inspect the evidence, record the experiment validation, return to the proposal and complete the review checklist and rationale. Jordan can read and discuss the fictional dataset-provenance proposal, without access to confidential records. Preview security proposals restrict discovery to the author and assigned eligible reviewer. No actual credentials, confidentiality, committee appointment, scientific validation, publication, release, compute allocation, or payout occurs. All edits are local to the demo session. The approved OS-04/05/07/08/09/12 policies (FD-020) guide the preview; formal governance, appeals and backend enforcement remain future work.

### Model improvement integration and release management (UI-14)

From the landing page, log in as Casey and choose **Release management** or open NIP-0004 from **Improvement proposals**. Select the two seeded eligible recommended changes (NIP-0004 and NIP-0005), pin their common Text reference baseline v0.1 and create a new release candidate such as 0.3-rc.1. Document integration and rollback plans, then submit for independent evaluation. An author or reviewer of a proposal does not automatically receive integration or release authority.

Log in as Riley and open RC-0001 in Release management to explore the independent integrated evaluation. Switch between the passing and regression comparison scenarios. Complete the six review checks and rationale; the illustrative regression keeps the candidate blocked. Log in as Morgan Ellis (new fictional release-review identity) and open RC-0002 to examine the seeded two-improvement dossier and exercise a separate hold or authorization decision. The exercise does not publish a model or change the public registry. Changes reset when switching demo identities; the seeded scenarios represent separate handoff states, not shared persistent records.

Only positive, independently recommended model-change evidence from public community projects can enter this preview; confidential, institutional, negatively validated or stale evidence cannot enter the integration workflow. No real model integration, inference, benchmark result, trained artifact, rollback, official committee appointment, license grant, publication or reward occurs. Release review thresholds and procedures are illustrative and are not adopted operational policy.

The normal account entry has no identity selector or unfinished authentication controls. Password reset, SSO, passkeys, two-factor and recovery require backend implementation; legacy URLs explain the limitation. Do not use real credentials. All new registrations reset on refresh or logout.

## Independent applications and deployment

See [ADR 0010](docs/decisions/0010-foundation-cloud-boundaries.md) for local review, public URL configuration, Railway service build/start commands, and pending identity and deployment decisions.

### Independent Neumae AI frontend (NAI-UI-17A/B)

The dedicated contributor application is in `apps/ai` (port 3002). Run
`pnpm dev:ai` or `pnpm build:ai` independently. This is a development-only
frontend preview of the Open Frontier landing, contributor workspace and
Shared Success Programme; it does not enable authentication, training,
financial transactions or model publication. Existing Foundation Labs is
preserved. See [AI integration handoff](docs/ai/NAI-UI-17A-B-frontend-handoff.md)
and [NAI-0001](docs/decisions/NAI-0001-independent-ai-frontend.md).
