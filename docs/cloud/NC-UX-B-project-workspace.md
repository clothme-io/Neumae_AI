# NC-UX-B — Visual project workspace (development preview)

The founder approved the project workspace design following NC-UX-A. This name is the frontend delivery sequence agreed after NC-00; NC-00 section 8's original UX-B refers to the goal wizard/recommendation work, and the NC backend roadmap remains unchanged.

## Experience

- Project directory with search, name, project type, monthly budget preference and an explicitly opened fictional Customer Assistant example.
- Workspace-scoped project drafts, isolated Production, Development and Staging views, visual relationships, service list and activity.
- Service detail shows relevant Overview, Usage, Settings and Backups (where applicable). No credentials, live backups, monitoring, actual usage, health or provider commitments are fabricated.
- Add service opens NC-UX-A's guided flow for the selected project/environment. Review can save a configuration plan (not a quote or deployment). Standalone NC-UX-A behavior stays unchanged.
- The draft project type is a planning preference only, not a deployed template. Sample dependencies are fixed illustrations; planned services are intentionally unconnected until backend validation.

## Scope and integration

Preview state is local React state keyed by identity, tenant and workspace, cleared on scope change, reload or logout. No storage, remote API, live resource, payment, provider credentials or backend changes. Connected account composition remains unchanged; real resource screens must be explicitly bound to verified project/environment membership, role and capability.

The operational implementation must consume real server-authoritative service topology, project and environment identities, eligibility, status, usage, quotes, budget enforcement and lifecycle operations. Unknown costs are unavailable, never falsely zero. Real templates need validated versions and approved whole-plan quotes. No project draft or saved plan in this preview authorizes provisioning.

## Validation

Domain validation, project creation and service plan browser journeys, sample topology inspection, mobile accessibility and refresh/scope clearing are covered by tests. CI remains the release gate.
