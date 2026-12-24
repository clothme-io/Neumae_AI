# ADR 0001: UI-first modular architecture

Status: implemented as a starter; not a production release.

Decision: pnpm + Turbo monorepo, Next.js App Router, strict TypeScript, Tailwind CSS, reusable accessible primitives, semantic tokens, explicit mock repository and use case. The attached v0.2 engineering standard is copied unchanged to the root. Actual shadcn/ui component installation, Storybook, generated OpenAPI client, React Hook Form, TanStack Query, additional domains and backend integrations are deferred until their first meaningful feature.

The Labs module owns a synthetic public model registry. Its application code calls a repository port; the mock adapter is selected from server-only composition. Views consume plain serializable data. Domain-layer tests do not need Next.js or external services.

The theme preference is non-sensitive UI state; it is the only persistent browser setting. No auth, tenancy enforcement or release authorization exists in this phase. The UI preview must not be mistaken for a hosted production application.
