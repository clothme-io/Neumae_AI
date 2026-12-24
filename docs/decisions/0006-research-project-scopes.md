# ADR 0006 — Research project grants and experiment records

Status: Accepted for the UI-07 development preview (24 December 2026).

- A research project has an explicit owning tenant/workspace, an independent project membership grant and a pinned registry baseline. Admission, programme reviewer/maintainer status and tenant ownership do not automatically confer project roles.
- Public and community discovery return an explicit summary projection; public summaries contain no team, requests, objectives, tasks, experiments, documents or activity. Private discovery and internal reads require membership and the matching workspace context. Explicit community/public project grants can be exercised from a personal context without inheriting owning tenant resources. Other organization/institution contexts cannot use these grants. Organization and institution projects are private-only in this preview.
- Mutations are checked against the current demo identity, active workspace, project and owner scope. Private cross-tenant sharing and private visibility migration are deliberately deferred. No browser authorization is real: every fixture is synthetic and inspectable in the client bundle.
- A project lead may invite or decide membership requests using accepted demo contributor records. Project reviewer grants are separate; only an assigned non-participating reviewer can authorize the next preview stage or independently validate an experiment. A data contributor can create research records and collaborate without code.
- All project state is in memory, reset on refresh or identity switch. Use seeded role scenarios and common snapshot tests to exercise separate collaborators; do not introduce a fake realtime service, persistence, upload, compute or reward service.
- The contracts/ports/use cases isolate views from the disposable mock repository. Future Rust authorization, storage, review assignment, versioned evidence and audit events must replace mocks before launch.
