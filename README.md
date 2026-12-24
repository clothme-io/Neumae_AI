# Neumae frontend — landing and onboarding refinement (v0.7.2)

A pnpm/Turborepo Next.js workspace. The root engineering standard and AGENTS.md are the instructions for contributors and coding agents.

## Run locally (macOS or Linux)

Prerequisites: Node.js 24 (or >=22.13), pnpm 11.25.0. Install pnpm if needed (`npm install -g pnpm@11.25.0`). From the project root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. Begin on the public landing page. Choose Create account, enter a fictional name and a new @example.test email, use the sample password and verification code 123456, select one of nine onboarding paths grouped by intended use, and complete setup to enter the relevant product. Log in with a seeded demo identity to bypass onboarding: Alex opens Personal; Jordan, Casey, Riley, Taylor and Drew open Labs. Switch workspaces/products using the workspace picker or Add experience. Personal and family chat is scripted; Cloud and Enterprise have scoped empty dashboards and real local workspace controls, not deployment/model-management services. New demo accounts and changes are in memory only. Visit /labs/models for the public model registry with fictional data and searchable capabilities. Model records have version-specific cards, licensing, evaluation evidence and release-readiness views. Visit /labs/playground for scripted text/code examples (no inference); see docs/ui05-implementation.md. Open /sign-in to choose a fictional identity, /onboarding after signing in, or /workspaces to manage demo workspaces. Read docs/ui04-implementation.md for exact demo steps. Visit /components for the interactive design system workshop: Foundations, Inputs & Actions, Feedback & States, and Data & Overlays. Visit /contribute to explore the programme, /contribute/apply to submit a fictional application, and /labs/contributors to see your status and admitted contributor dashboard. Casey and Riley have explicit demo programme review grants; Jordan, Casey and Riley demonstrate data, engineering and research contributor profiles. Taylor and Drew demonstrate information requests and appeals. See docs/ui06-implementation.md. Visit /labs/research to browse fictional research, create scoped projects, collaborate on tasks and notes, and explore synthetic experiment review. See docs/ui07-implementation.md. Visit /labs/datasets for scoped dataset discovery, Knowledge Studio, bounded synthetic file import, independent review and immutable versions linked to research. See docs/ui08-implementation.md. Theme selection persists on this device. There is no production authentication, tenancy, inference, model release or infrastructure provisioning. Demo session and workspace changes are in memory only and reset on refresh, sign-out or identity change.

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
- apps/web/: Next.js App Router, Labs vertical slice, shell and client theme control.
- packages/brand, contracts, config, tokens, ui: shared foundation. Future package/domain directories will be added when used, not prepopulated with empty layers.
- scripts/check-architecture.mjs: initial dependency direction checks.
- tests/e2e/: browser smoke and interaction checks.

## Next increment

The refined public entry experience has been approved for this UI-only increment. Individual workspace feature development remains paused until entry regression checks and pull request review are complete. Improvement proposals and governance remain planned as a subsequent milestone. Integrate Rust only after UI/API contract review.

The symbol is the supplied raster artwork, not a reinterpreted monogram. The revised wordmark is a raster reference, not a final vector master. The UI uses CSS theme treatment; Geist Sans and Mono are the provisional interface fonts, and polished vector assets remain pending. No external AI or cloud service is contacted.
