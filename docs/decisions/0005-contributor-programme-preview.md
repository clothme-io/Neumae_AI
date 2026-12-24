# ADR 0005 — Contributor programme preview scope

Status: UI-06 implementation decision (frontend only).

Contributor admission is a Labs programme capability, not an organization membership role. A programme scope identifies the selected fictional person and the founding preview programme; the active organization workspace cannot grant programme admission or review access. Reviewer privileges come from explicit synthetic programme grants, with assignment, conflict checks and a distinct recommending and deciding actor. Appeal review excludes the prior deciding actor. These are demonstration rules, not authoritative admission criteria.

The contributor adapter has separate applicant, profile and review projection methods. The applicant projection excludes reviewer-only events, assignment, recommendation and conflicts; profile previews exclude private evidence. The session provider resets on refresh, sign-out or sign-in (including same identity). No persistence, real user information or production authorization is implemented. Independent actor transitions are tested against one mock repository snapshot; the UI uses separately seeded fictional cases when switching identities, not shared private state. No real invitation email, evidence file upload, actual public profile or funded obligation exists.

Existing Clean Architecture, shared primitives and tokens remain in use. No new dependencies or network services.

The Labs client-safe public entry point (client.ts) is separate from the server-facing index. The architecture check permits the explicit client entry point, while the Next.js production build verifies server-only import boundaries.
