# Neumae repository instructions

Read [Neumae-Frontend-Engineering-Standard.md](./Neumae-Frontend-Engineering-Standard.md) before changing architecture or implementing a feature. It is the canonical frontend engineering guide (founder-endorsed architecture, v0.2). The instructions below are its actionable repository summary.

## Implementation scope

- The Next.js frontend defaults to a development preview. BE-02 adds opt-in real account and tenant flows backed by independently deployable Rust services under `backend/`; read `backend/AGENTS.md` before backend changes. Keep model, research, GPU, deployment, billing and compensation examples clearly synthetic; connected account mode must not present synthetic records as real.
- Preserve the previous prototype as a reference only. Do not embed it as production code.
- Use the supplied Neumae symbol, revised wordmark and canonical brand config in packages/brand; do not hardcode product names in features when a brand config value exists.

## Mandatory architecture

- DDD bounded contexts in apps/foundation/src/modules and apps/cloud/src/modules; shared account modules in packages/account/src/modules. Modular monolith, vertical feature slices, dependency inversion. No premature abstractions, micro-frontends or heavy DI framework.
- Clean Architecture: feature/views -> application use cases -> domain and repository ports; infrastructure adapters implement ports. Wire at composition only. Domain is pure TypeScript and framework-independent; app routing composes public module APIs.
- Enforce SOLID, DRY, KISS, YAGNI, composition over inheritance, separation of concerns, single source of truth, repository/adapter patterns and explicit workflow state transitions. Avoid any, hidden dependency cycles and duplicated knowledge.
- Keep public contracts in packages/contracts (preview DTOs remain separate from the actual versioned OpenAPI operational contract). Do not invent live endpoints or bypass Rust authorization.
- Treat identity, tenant, membership, workspace and profile as distinct. All future private resource requests and caches must be scoped; mock UI is not access control. Avoid sensitive data in logs, URLs or persistent browser state.

## UI and quality

- Use shared accessible primitives and semantic tokens; support light, dark and system themes. Include keyboard focus, responsive behavior, empty/loading/error/denied states when applicable. Use no fake enabled controls.
- Server Components by default; interactive islands use Client Components. Keep secrets and server composition out of browser code.
- All changes must pass pnpm check:architecture, lint, typecheck, unit tests, formatting and production build; run browser tests for UI changes. Record any actual blocker or unverified test.
- Material technical choices and exceptions require an ADR in docs/decisions. Add dependencies only when needed.

## Concurrent agent collaboration

- Before every implementation, review remote main, recent commits and all open pull requests. Compare their changed files against the intended scope; update the working baseline and reconcile overlaps before editing.
- Recheck the latest main and open pull requests immediately before committing or merging. Use a focused branch and explicit file list; preserve all unrelated changes and never force-push, reset, or overwrite another agent's work. If an overlap cannot be reconciled safely, ask the founder before proceeding.
