# UI-07 — Research Workspaces & Collaboration (v0.6.0)

Approved scope: UI-07A–F, browser-only research preview.

- A: /labs/research — project directory with search, category, discipline, model capability and status filters. My projects displays scoped memberships and pending requests/invitations.
- B: /labs/research/new — objectives, discovery summary, hypothesis, evaluation criteria, ownership, visibility, model/version and requested disciplines. An admitted contributor who is an owner/administrator of an eligible workspace may create a preview record.
- C: /labs/research/[projectId] — overview, actual local-state metrics and project navigation, including access-denied states.
- D: Team membership, independent project roles, tasks with assignee and priority, discussions/replies, text document revisions and attributed activity. Settings include public/community visibility, requested disciplines and archive/read-only state.
- E: Experiment records have pinned baseline, synthetic dataset-reference metadata, method, collaborators, independent reviewer, comparative metrics, result limitations and reproducibility notes. Draft → methodology defined → review requested → exploration authorized → results recorded → independent validation → validated, needs revision or negative results. Preview authorization is not a compute grant or official model release.
- F: Contracts, domain, repository port, use cases, composition, in-memory adapter, scoped tests and responsive themed UI. See ADR 0006.

## Demo scenarios

1. Guest: discover public projects; internal deep links and private projects are unavailable.
2. Jordan Lee: data-only contributor; request to join Alignment evaluation, update assigned labels-review task in Efficient inference, reply to a discussion and revise research notes. No engineering prerequisites.
3. Casey Chen: lead Efficient inference; create a new project, experiment and task, approve the seeded Code quality evaluation request and explore membership controls. Switch to Atlas Institute to view its private research; switching away removes access.
4. Riley Park: accept the seeded Code quality evaluation project invitation and explore the independent-validation stage of Efficient inference. Record an illustrative validation or negative outcome.
5. Alex Morgan: browse public discovery but cannot create or request project membership before admission.

All changes reset on sign-in, sign-out, refresh or identity switch. The preview does not communicate between users or store anything outside memory. Use only fictional content. Private project creation is supported; private collaboration invitations, private visibility migration and organization/institution public publishing are deliberately deferred. No live data ingestion, storage, weights, notebooks, compute, billing, rewards or production authorization. UI-08 covers dataset contribution and versioning; UI-09 proposals; compute and rewards remain later milestones.
