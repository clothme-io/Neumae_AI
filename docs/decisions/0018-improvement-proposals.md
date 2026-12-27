# BE-07 — Improvement Proposals & Scientific Review

Status: founder-approved implementation slice; pull request validation pending. Foundation only.

## BE-07A–F

- A: immutable numbered revisions, proposal category and visibility, auditable stage changes; PostgreSQL is authoritative.
- B: admitted contributors may create standalone proposals within their own community Labs workspace. Workspace ownership is checked against persisted membership, not client claims. Research project, dataset and experiment IDs are deliberately not accepted until the respective live registries exist. Optional baseline references must point to a published release with a verified artifact; this is not experiment evidence.
- C: technical triage and discussion, independently provisioned reviewer grants, strong authentication, first eligible reviewer claims under a transaction lock. Authors cannot select or review themselves. Reviewer claim reason is an independence/conflict disclosure; recusal excludes that reviewer from future claims on the same proposal. Confidential queue metadata is minimal; only the author and currently assigned reviewer can view confidential content.
- D: concept assessment uses four independent checks. Research and implementation proposals cannot receive a technical recommendation without verified empirical evidence; the experiment registry is not live. A verified baseline is rechecked at submission and recommendation. An accepted exploration or recorded concept recommendation is neither scientific proof nor model release authorization.
- E: request changes, defer, reject, withdraw, independent validation and concept-only recommendation. Revisions reset assignment and return to triage after a change request or deferral. Stage and revision checks reject stale mutation. Events and revision contents are append-only. No proposal can alter model weights, invoke compute, authorize funds or trigger a release.
- F: Foundation PostgreSQL RLS, scoped API routes and generated types; author/reviewer/community access and denied operations covered in disposable database integration tests. Cloud has no proposal routes or migration.

## Authorized workflow and API handoff

`GET/POST /api/v1/account/proposals`, `GET /api/v1/account/proposals/review`, `GET /api/v1/account/proposals/{id}`, and `POST .../{id}/revisions|actions|comments`. Foundation account session; same-origin protection on writes. JSON payloads bounded by existing API body limit. Maximum 50 revisions, 200 comments per proposal, 100 list/queue rows and 500 history rows per response for this slice.

Community visibility means **current submitted revision** and intentional discussion are shared with admitted contributors. Private draft history, internal actor IDs, tenant/workspace IDs and review decision reasons are not in the community list/detail projection. Confidential proposals do not appear in community lists. Reviewer queue contains only ID, category, visibility, stage and revision; no title or author identity until privately assigned. Author/assigned reviewer can access historical revisions and decision reasons. Review grants need operator provisioning; revocation stops privileged access. Operator recovery of stalled assignments, public standards publication, moderation/reporting, pagination, researcher-team/project scopes and independently verified experiment evidence are pending. No public anonymous proposal list yet. Claim records a written independence declaration; independent governance must still verify real conflicts.

The frontend agents should add the exact routes/methods to Foundation's existing BFF allowlist and replace preview DTOs with generated ImprovementProposal types. Do not expose the backend to the browser directly or add these routes to Cloud. No UI or account proxy files were changed by BE-07.
