# NC-BE-A — Scoped Cloud project, environment and service plans

Status: backend integration contract; persistent planning only. No service deployment, provider credential, quote, automatic charge, paid compute or Cloud UI changes.

## Ownership and operations

- Only the Cloud database migrates. Identity and current explicit workspace membership are checked on each request in Rust and in SECURITY DEFINER database functions. Cloud/enterprise workspaces may hold infrastructure plans; a personal intelligence workspace does not automatically obtain infrastructure permissions. Users with personal accounts may create/use an authorized Cloud workspace.
- Workspace members read plans, while owners, administrators and developers write. Membership administration and spending authorization remain separate. Every mutation records a scoped account audit event. Private tables are not directly granted to API users, worker or dispatcher.
- Server-generated resource UUIDs, UUIDv4 idempotency keys (scope, creator and immutable create spec), tenant serialization, bounded catalog sizes (100 projects/workspace, 20 environments/project and 100 service plans/project), exact hierarchical foreign keys, optimistic per-record version conflicts and case-insensitive environment name uniqueness.
- Creating a project atomically creates Production, Development and Staging environments. Custom environments can be added and names changed with stable IDs. Service plans belong to an environment in the exact project. Kind and environment are fixed on creation; moving/deleting, deployment, templates and dependency graphs need dedicated lifecycle policy. Separate resources do not change one another's versions.
- Budget preference is optional, exact positive USD minor units as a string, empty string means not configured. It is neither a provider quote nor spending authority; maximum 999999999 cents, threshold 50/80/100. Region/provider choices encode only user preferences. Future capability validation, normalized supplier prices, configurable transparent markup, template versions, budgets and charge authorization belong to NC-BE-B–D. No secret, connection or arbitrary JSON config accepted.

## Frontend integration handoff

Base: `/api/v1/account/tenants/{tenant}/workspaces/{workspace}/cloud/projects`.

- GET list, POST create project (returns detail: project + environments + service plans).
- GET and PATCH /{project}: detail and version-controlled project name/budget.
- POST /{project}/environments and PATCH /{project}/environments/{environment}: custom environment and rename.
- POST /{project}/services and PATCH /{project}/services/{service}: save and update service plans.
- Use same-origin account session, generated versioned OpenAPI DTOs; mutation requests require Origin. Handle 401/403/404/409/503 explicitly. Use current workspace authorization, never infer from a UI tenant label. Service state is always `planned`; never synthesize a real resource/provider quote. Use list/detail and store returned IDs rather than preview sample IDs. The list is bounded; project detail provides the scoped list of environments and services. Feature-specific CPU, GPU/model, recipe, backup, HPA, secrets, actual provider resources and advanced deployment metadata remain separate typed contract increments.

Actual PostgreSQL tests cover same-tenant nonmember and read-only roles, cross-tenant reads, foreign environment binding, idempotency, concurrent version conflict, default/custom environments and audit-producing metadata updates.
