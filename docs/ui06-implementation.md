# UI-06 — Founding Contributor Programme

Version 0.5.0. All records, names, decisions and invitations are fictional. Never enter real private evidence, data or credentials.

| Stage  | Route                                                          | Functionality                                                                                                                                                          |
| ------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-06A | /contribute                                                    | Public programme, tracks, recognition, invitation entry                                                                                                                |
| UI-06B | /contribute/apply                                              | Focused six-step application; multi-discipline and data-only paths; optional evidence description, sample code, policy acknowledgment                                  |
| UI-06C | /labs/contributors/application                                 | Applicant-only projection, status history, information response, withdrawal, appeal request                                                                            |
| UI-06D | /labs/review/contributors                                      | Explicit programme review grant, queue filters, record review, assignment, recusal, notes, information requests, recommendations, separate decision, invitation drafts |
| UI-06E | /labs/contributors, /labs/contributors/profile                 | Admitted programme dashboard, profile preferences, five membership levels, separate founding/maintainer recognition                                                    |
| UI-06F | packages/contracts, Labs domain/application/adapter, tests, CI | Typed mock contracts, scoped projection and workflow tests, accessibility and responsive checks                                                                        |

## Try the demo

- Alex Morgan: new application. Choose a track or multiple tracks, use the optional sample code FOUNDING-DEMO, fictional information and submit. Track or withdraw without refreshing. UI-04 contributor onboarding also links here.
- Taylor Reed: seeded information request; respond with fictional clarification. Drew Kim: seeded negative decision; request a preview appeal.
- Jordan Lee: admitted data contributor, Casey Chen: admitted engineer, Riley Park: admitted researcher. View tailored opportunities and edit profile preferences. No public profile is actually published.
- Casey and Riley have independent fictional reviewer grants, not because of their workspace roles. Casey can review Morgan, assign Avery, and decide Sam's seeded recommendation from Riley. Riley can review assigned cases but cannot decide their own recommendation. Recusal removes record access. Create/revoke synthetic invitation drafts. No generated invitation is sent or carried between sessions.
- Refresh, sign out, or sign in again to reset the in-memory data. Applicant and reviewer screens demonstrate seeded scenarios separately on identity switch; no cross-session access to actual submissions. Real applicant/reviewer sharing, email, identity validation, secure evidence upload, operational admission procedures and storage require Rust integration and production gates.

Programme policy is unchanged. Founding recognition, membership progression, Core Maintainer responsibility, compute allocation, rewards, grants, and Shared Success are separately governed. No compute, contributions, proposals or financial services are enabled. See ADR 0005 and docs/validation.md.
