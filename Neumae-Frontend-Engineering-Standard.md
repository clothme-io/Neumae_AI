# Neumae — Frontend Engineering Standard
Version: 0.2 | Status: Founder-endorsed Clean Architecture, mandatory patterns and project structure; remaining implementation selections subject to validation | 23 December 2026

## 1. Scope and priorities
This standard applies to the future Next.js frontend for Neumae Personal, Labs, Cloud, Enterprise, Developer and Foundation-facing products. Build the UI first, using realistic, synthetic fixtures and stable contracts. Do not implement the Rust backend, live GPU jobs, infrastructure provisioning, billing, rewards or production authentication in this UI-only phase. Retain the existing Sovra prototype as a reference, not a production codebase. The approved business policies remain unchanged; the new brand is Neumae.

Normative words: MUST = required; SHOULD = default unless a documented reason justifies deviation; MAY = optional. Proposed technology choices must be validated before implementation.

## 2. Core engineering principles
- MUST organize modules by business capability (Domain-Driven Design bounded contexts), not only generic technical folders. Define a common vocabulary: account, tenant, membership, workspace, intelligence profile, project, service, model version, dataset, proposal, evaluation and contributor. Keep ownership and lifecycles explicit.
- MUST use a modular monolith for the initial frontend; no micro-frontends without evidence of independent deployment needs.
- MUST apply vertical slices within domains: a use case owns its UI, input validation, queries/mutations, tests and adapters as needed.
- MUST separate UI rendering, application/use-case coordination, pure domain rules and infrastructure adapters. Do not replicate Rust's authoritative permissions, billing, or domain enforcement in TypeScript.
- MUST follow SOLID pragmatically, especially single responsibility, dependency inversion at external boundaries and interface segregation. Prefer composition over inheritance.
- MUST follow DRY for stable semantics and contracts, not premature abstraction. Use the rule of three as a heuristic; extract duplicated knowledge rather than incidental similar markup.
- MUST follow KISS and YAGNI. No empty service layers, speculative frameworks, unnecessary classes, or generic abstractions.
- MUST use explicit typed dependencies, predictable data flow, immutable state updates, and pure functions where possible. Avoid implicit global state and circular imports.
- MUST apply component composition, single source of truth, contract-first integration, adapter and repository patterns where applicable, and explicit state-machine transitions for workflows. These are part of the founder-endorsed mandatory patterns; avoid a speculative abstraction for trivial behavior.

## 3. Workspace layout
Proposed: pnpm workspaces + Turborepo, TypeScript strict mode, Next.js App Router.
```text
neumae/
  apps/
    web/
      src/
        app/                    # Next layouts, routes, error/loading boundaries
          (public)/
          (auth)/
          (onboarding)/
          (workspace)/
            personal/
            labs/
            cloud/
            enterprise/
            developer/
        modules/
          identity/
          tenancy/
          onboarding/
          personal/
          labs/
          cloud/
          enterprise/
          developer/
          billing/
          contributor-rewards/
          governance/
      public/
  packages/
    ui/                         # reusable accessible visual primitives
    brand/                      # brand names, logo registry, metadata
    tokens/                     # semantic theme values
    contracts/                  # schemas, versioned DTOs, generated API types
    api-client/                 # transport, errors, auth-safe request adapters
    i18n/                       # locale/messages/formatting when needed
    config/                     # TypeScript, lint and formatting configs
    test-support/               # shared synthetic fixtures and test harnesses
  docs/
    decisions/
  AGENTS.md
```
An individual module uses Clean Architecture within its bounded context. Vertical slices own their use-case-specific UI, coordination and tests. Simple features may colocate small files rather than create empty layers. Example:
```text
modules/labs/
  index.ts                     # documented public entry point
  domain/
    entities/
    value-objects/
    services/                  # pure, framework-independent domain logic
  application/
    ports/                     # repository/service interfaces
    use-cases/                 # orchestration, domain calls and view-model mapping
  infrastructure/
    adapters/                  # real and mock repository implementations
  features/
    submit-dataset/
      dataset-form.tsx
      schema.ts
      view-model.ts
      submit-dataset.test.ts
    model-registry/
    improvement-proposals/
  composition/                 # server/client-safe wiring of concrete dependencies
```

### Clean Architecture — React article adapted for Neumae
The founder shared João Paulo C. Marra's React Clean Architecture article (22 February 2024). It distinguishes presentation, use-case coordination, repository interfaces, concrete data operations and UI-independent services. Neumae incorporates these as follows:
- View maps to the domain's feature/presentation components and strongly typed ViewModels. Next.js routes compose them.
- Use cases map to application/use-cases: orchestrate actions, depend on narrow ports and pure domain functions, and map results into presentation-safe data.
- Repositories map to application/ports (interfaces). Adapters implement those interfaces in infrastructure. Pass dependencies explicitly from composition, not by importing a concrete singleton directly into a use case.
- Pure services belong in domain/services. External services are reached via application ports and infrastructure adapters, not domain imports.
- Keep Next.js and React hooks in the presentation/integration boundary, with distinct server and client composition entry points as needed. Do not pass non-serializable repositories or secrets across the Server Component boundary.
- Rust remains authoritative for business rules, financial decisions and permissions. The frontend domain layer expresses presentation-safe concepts and workflows, not independent backend enforcement.
- Consider CQRS or event sourcing only for measured requirements, not as an MVP mandate. No heavy dependency-injection framework without a documented need.

Illustrative dependency direction (compile-time imports):
```text
Next.js route -> feature/view -> use case -> pure domain
                                  |
                                  v
                           repository port
                                  ^
                                  |
                   mock / HTTP repository adapter
```
Composition wires the selected adapter into the use case. Tests inject a synthetic implementation, so neither the view nor the use case needs to know whether the backend is live.

## 4. Dependency and layer rules
- app routes may import module public entry points and shared packages. They compose screens and layouts; they do not own large business implementations.
- Presentation may depend on application and pure domain contracts; application depends on pure domain and capability ports. Infrastructure implements those ports. Wire adapters at a composition boundary.
- Domain code MUST NOT import React, Next.js, fetch, API clients, browser APIs or framework-specific stores.
- Shared packages MUST NOT import application modules, route implementations or other private app code. UI primitives MUST be business-agnostic.
- Cross-context calls MUST use deliberate public exports, documented interfaces or versioned events. No deep imports, circular dependency chains or direct access to another module's private store.
- Use ESLint restrictions and dependency graph checks in CI. Any exception requires a small architecture decision record (ADR).

## 5. Component design
- Use semantic, accessible primitives (proposed Tailwind CSS and shadcn/ui primitives, customized to Neumae). Organize component layers: tokens → primitives → compositions → domain features → pages.
- Compose smaller components through children/slots, sensible variants and typed props. Avoid giant prop matrices, excessive inheritance, or one “universal” component for unrelated use cases.
- Separate presentational pieces from fetching or mutation coordination when that separation improves testing or reuse.
- Prefer controlled form inputs only when needed and colocate state. Refactor components when they own unrelated responsibilities, not solely based on arbitrary line counts.
- Follow progressive enhancement and browser-native semantics. Use a real button for an action and a link for navigation.
- Every async screen MUST have loading, empty, success, partial/error and retry states where applicable. Include disabled / permission-denied and quota-exhausted states.
- Use route-specific layouts: focused onboarding without the full console sidebar; personal conversational layout; cloud/labs/enterprise console shells.

## 6. Next.js, rendering and state
- Server Components by default for layouts and noninteractive routes; narrowly scoped Client Components for event handlers, local state and browser APIs.
- Never ship credentials, service tokens, server-only imports or private environment variables to the browser. Mark server-only modules and test boundaries.
- Data ownership: URL for shareable filters/tabs/pagination; React local state for local UI; TanStack Query for interactive remote state, mutations, invalidation and polling where needed; optional Zustand for truly shared client-only UI state. Do not copy server data into a global store.
- Use React Hook Form and Zod for sufficiently complex forms; validate again in authoritative backend. Never trust frontend validation as security.
- Use the browser's native streaming APIs / SSE for model output and job progress when supported by the backend; reserve WebSockets for genuine bidirectional realtime needs.
- Use server-only API adapters or a thin Next.js BFF when needed; the eventual Rust API owns authoritative business logic. No direct database, RabbitMQ, Dragonfly, ReadySet or Kubernetes credentials from browser code.
- Explicitly scope all cached data and requests by tenant, workspace, user/authorization context and resource. Default sensitive authenticated responses to private/no-store until safe caching behavior is validated. On logout or tenant change, cancel outstanding requests, remove prior scoped caches and close streams.

## 7. Contracts and integration
- Define versioned OpenAPI contracts with Rust; generate TypeScript types/client from the approved contract where practical. Runtime-validate untrusted payloads with schemas where necessary.
- Use adapter/repository ports for domain capabilities that depend on IO. Provide mock and real implementations of the same interface with a single composition-root selection. Avoid a repository class for each trivial API call.
- Mock mode MUST be explicit, use synthetic fixtures, and exercise delayed, empty, failed, denied and budget-limited states. Never claim that a draft, generated model, compute job or payment is real.
- Use standardized error envelopes, stable resource IDs, idempotency keys for retryable mutations when backend supports them, and request correlation IDs. Render errors safely without exposing internals.
- Treat background job states as explicit state transitions, not combinations of arbitrary booleans. Display queued, provisioning, running, cancel-requested, failed, completed and terminal states as applicable.
- The frontend may follow progress through API/SSE. RabbitMQ is a backend transport, Crossplane an infrastructure control plane; neither is a browser API.

## 8. Multi-tenancy and private intelligence
- Distinguish an authenticated person from a tenant, tenant membership, workspace and selected intelligence profile. A personal tenant is independent of enterprise membership.
- Tenant context is explicit in route/resource queries and validated server-side by Rust. The UI hides or disables unavailable controls but is never authorization enforcement. Tenant IDs in URLs, claims, query keys or form data alone do not confer access.
- Every authenticated query, optimistic mutation, upload, stream, and cached result must be correctly scoped. Test user A vs user B, tenant A vs tenant B, role changes, logout, switching during pending requests and shared-device isolation.
- Never put prompts, private memories, access tokens, uploaded document contents or personal data in analytics, console logs, public URLs, or persisted client stores by default.
- Production isolation and security gates require backend enforcement, audit, threat modeling and independently verified tests; UI mocks cannot prove security.

## 9. Visual identity and implementation rules
- Canonical brand registry in packages/brand. Store name "Neumae", display labels, product suffixes, legal-name config, approved logos and metadata. Do not hardcode the old name or a domain that has not been verified. i18n and legal text handle their own controlled content.
- Founder selected the supplied flowing black Neumav symbol as the Neumae symbol; preserve its exact geometry. Preserve the supplied lowercase wordmark style, replacing only the final v with e. Use the original user-supplied symbol as the reference, not the alternate N monogram from the earlier concept board. Final vector master and minimum-size checks remain pending.
- Reuse the approved prototype palette through semantic tokens, not ad hoc hex values in feature components:
  - light: canvas #FAFAF8, surface #FFFFFF, ink #151515, muted #686866, line #E2E2DF, primary #151515, on-primary #FAFAF8
  - dark: canvas #151515, surface #1D1D1D, ink #FAFAF8, muted #B5B5B2, line #353535, primary #FAFAF8, on-primary #151515
  - status colors: light success #236B44, warning #805715, danger #A13030, info #355987; dark success #8CD6A9, warning #F0CA87, danger #F6A6A6, info #AFC9F3.
- Proposed font: Geist Sans or Inter (confirm after logo review); Geist Mono or equivalent for code, identifiers and logs. Use a restrained 4px spacing scale, consistent radii, reserved chart colors and Lucide iconography.
- Both light/dark and system preference; test first paint, theme persistence, keyboard focus, reduced motion, responsive sizes and high zoom. Do not rely on color alone for status. Target WCAG 2.2 AA; validate real contrasts and interactions rather than asserting compliance.
- No inaccessible custom controls when established primitives meet the need. No unnecessary badges, filler headings, decorative numbers or visually indistinguishable clones of proprietary products.
- Lockups required after approval: black and white symbols, wordmarks and combined lockups, exact vector master, PNG exports, app icon/favicons and clear-space/minimum-size guidance. Brand board previews are concepts, not final vectors.

## 10. Quality, performance and CI
- TypeScript strict, ESLint, Prettier, deterministic lockfile, minimal dependencies with reviewed licenses. Prefer unknown plus validation over any. No ignored failures, unexplained ts-ignore, hardcoded secrets, giant global stores or unreviewed dependency additions.
- Vitest + React Testing Library for pure/domain logic, component and contract integration tests. Playwright for real browser workflows across themes and viewports; accessibility checks with axe plus manual keyboard/screen reader checks.
- Storybook or equivalent component workshop for primitives, variants, states and visual regression.
- Require formatting, lint, architecture boundaries, typecheck, tests and production build on every pull request. Add browser smoke/e2e and visual diffs for affected UI; no arbitrary global coverage percentage substitutes for testing risk.
- Monitor Core Web Vitals on representative devices; lazy-load genuinely expensive client features, avoid oversized bundles, optimize imagery, paginate/virtualize large lists when measured, progressively stream loading. Set measurable performance budgets after baseline measurements.
- Keep structured logs scrubbed of personal data; capture errors with correlation identifiers, not private prompts/datasets.
- Use lightweight ADRs for material technical choices, migration decisions and exceptions. Require domain/tenant review for sensitive features.

## 11. Build sequence and definition of done
1. Approve Neumae brand assets and standards.
2. Create the Next.js monorepo, lint/type/test/build pipeline and centralized brand config.
3. Build primitives and a component workshop in both themes.
4. Build focused onboarding, identity/tenant selection, product layouts and navigation.
5. Implement public model registry, model details and playground with explicit mock status.
6. Implement contributor onboarding, research, collaboration, dataset contribution and improvement proposals.
7. Implement Cloud projects, environments, service deployment and one-click templates UI.
8. Extend Personal and Enterprise UI as prioritized; connect versioned Rust contracts only after UX review.

A UI slice is done only when it follows domain boundaries, uses tokens/primitives, includes applicable interaction states, works in both themes and responsive layouts, is keyboard-accessible, uses explicit mock/live contracts, includes tests, and passes the agreed CI checks. No real infrastructure, training, authorization, rewards or billing is implied by UI completion.

## 12. References
- João Paulo C. Marra, React Clean Architecture: A Guide for Scalable, Testable Apps (2024): https://medium.com/@joaopaulocmarra/react-clean-architecture-a-guide-for-scalable-testable-apps-7639dbafd98a
- Next.js: https://nextjs.org/docs/app/getting-started/server-and-client-components
- Next.js: https://nextjs.org/docs/app/getting-started/fetching-data
