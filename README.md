# Neumae frontend — UI-05 public model registry, release and playground

A pnpm/Turborepo Next.js workspace. The root engineering standard and AGENTS.md are the instructions for contributors and coding agents.

## Run locally (macOS or Linux)

Prerequisites: Node.js 24 (or >=22.13), pnpm 11.25.0. Install pnpm if needed (`npm install -g pnpm@11.25.0`). From the project root:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. The development default is a Labs model registry with fictional data and searchable capabilities. Model records have version-specific cards, licensing, evaluation evidence and release-readiness views. Visit /labs/playground for scripted text/code examples (no inference); see docs/ui05-implementation.md. Open /sign-in to choose a fictional identity, /onboarding after signing in, or /workspaces to manage demo workspaces. Read docs/ui04-implementation.md for exact demo steps. Visit /components for the interactive design system workshop: Foundations, Inputs & Actions, Feedback & States, and Data & Overlays. Theme selection persists on this device. There is no production authentication, tenancy, inference, model release or infrastructure provisioning. Demo session and workspace changes are in memory only and reset on refresh, sign-out or identity change.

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

UI-06: founding contributor applications and review. Integrate Rust only after UI/API contract review.

The symbol is the supplied raster artwork, not a reinterpreted monogram. The revised wordmark is a raster reference, not a final vector master. The UI uses CSS theme treatment; Geist Sans and Mono are the provisional interface fonts, and polished vector assets remain pending. No external AI or cloud service is contacted.
