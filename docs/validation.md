# UI-02 validation

Validated in the development workspace on 23 December 2026.

- pnpm install: completed; pnpm-lock.yaml generated.
- Architecture dependency check: passed (20 source TypeScript files).
- ESLint, TypeScript strict check and Prettier: passed.
- Vitest: 4 tests passed.
- Next.js production build: passed.
- Playwright: 2 tests passed, using a separately installed Chromium 158 binary in the QA environment. Browser tests cover search, model detail, navigation, theme persistence, mobile menu and empty results.
- HTTP smoke: public registry, filtered records, empty results, detail page and component workshop rendered; unknown model route verified as 404 after placing the loading boundary inside the registry page.
- Visually reviewed light and dark registry screenshots at 1440px; no page-level JavaScript errors during the visual check.

This is a UI-only starter, not a security, production readiness or WCAG compliance certification. It has not been run on the founder's local Mac. The default Playwright browser packages require installation on that machine as described in README.

# UI-03 validation

Validated in the development workspace on 23 December 2026.

- Architecture dependency check: passed (36 TypeScript source files).
- ESLint, TypeScript strict check and Prettier: passed.
- Vitest: 22 tests passed, including 18 semantic contrast checks.
- Next.js production build: passed.
- Playwright: 7 tests passed, including the registry regression tests, component interaction, keyboard support, responsive layout, and automated axe accessibility smoke tests for all four workshop tabs and the open dialog in both themes.
- Visual inspection: light and dark desktop layouts and dark mobile layout. The table is intentionally horizontally scrollable below its minimum content width.

The workshop uses synthetic, in-memory data. Automated contrast and accessibility checks are not a WCAG compliance certification. The provisional Geist typography and raster wordmark remain subject to final brand asset approval. No production identity, tenant authorization, model inference or cloud service is connected. This release has not been run on the founder's local Mac.

# UI-04 validation

Validated in the development workspace on 23 December 2026.

- Architecture dependency check: passed (76 TypeScript source files).
- ESLint, TypeScript strict check and Prettier: passed.
- Vitest: 52 tests passed, including all nine onboarding state-machine paths and mock tenant outcomes, stale-scope rejection, role restrictions, invite validation, identity changes, previous registry tests and token contrast tests.
- Next.js production build: passed; 35 static pages generated plus dynamic workspace and registry routes.
- Playwright: 14 tests passed (7 existing regression tests, 7 UI-04 tests). Representative browser flows include signup/verification, data-contributor and personal onboarding, enterprise configuration, owner/viewer/researcher workspaces, member role changes, invitations, joining, sign-out, recovery, mobile navigation, and light/dark automated axe checks. All nine role paths are unit-tested; not all nine were individually traversed end-to-end in the browser.
- Visual review: sign-in and workspace directory in light theme at 1440px; onboarding selector in both themes at 1440px and dark at 390px. No page-level JavaScript errors observed during the visual run and no horizontal overflow on the mobile selector.
- Corrected the first-run browser issue where the wizard's button type changed from button to submit while the click was being processed, and an accessible-name mismatch on the workspace picker. Full suite passed after fixes.

The frontend does not provide production authentication, authorization, tenant isolation or contributor membership approval. All fixtures are publicly inspectable, all preview changes are in memory, and the demo uses fictional identities and email addresses. The sign-in/reset forms accept only sample credentials. Family and personal paths reuse the existing personal workspace (custom names entered there are not applied to an existing workspace; use its settings to rename it). Full family profiles, detailed contributor applications, live identity providers and private data handling are pending. Accessibility checks are targeted smoke tests, not full WCAG certification. No local Mac verification. Vitest emits a non-blocking Vite config-loader migration warning.

# UI-05 validation

Validated in the development workspace on 24 December 2026.

- Architecture dependency check: passed (91 TypeScript source files).
- ESLint, TypeScript strict check and Prettier: passed.
- Vitest: 66 tests passed, including 14 new model release / playground tests and all existing registry, tenancy, onboarding and token tests.
- Next.js production build: passed; 36 static pages generated, plus dynamic registry, playground and workspace routes.
- Playwright: 20 tests passed (14 prior regression tests and 6 UI-05 tests). Browser checks cover model stage filtering, version selection, evidence and licensing navigation, archive/unavailable state, scripted output, stop, retries, simulated failure and limit, model change during a run, unknown version 404, mobile overflow, and light/dark automated axe smoke checks of release overview, evaluation evidence and playground.
- Visual review at 1440px: registry and model overview in light theme; evaluation evidence and scripted response in dark theme. Dark playground checked at 390px with zero page-level horizontal overflow. No page-level JavaScript errors observed in visual run.
- No new dependencies. Canonical engineering standard unchanged.

All records and benchmark chart samples are fictional. No trained model, actual evaluation scores, artifacts, model license, inference, token metering, billing or real release/approval has been implemented. Temperature and output token budget are configuration previews only. Custom prompts receive a fixed demonstration; available sample prompts produce fixed scripts. Multimodal and archived examples cannot run. The full contributor application workflow is pending UI-06. Accessibility smoke checks do not constitute WCAG certification. No local Mac verification. Vitest retains the non-blocking Vite config-loader migration warning.

# UI-06 validation

Validated in the development workspace on 24 December 2026.

- Architecture dependency check: passed (113 TypeScript source files).
- ESLint, strict TypeScript, Prettier and Next.js production build: passed (42 generated pages plus dynamic routes).
- Vitest: 72 tests passed, including six new contributor programme workflow tests. Covers all three disciplines, data-only and multi-track applications, duplicate and invitation validation, scoped applicant/profile projections, review assignment, recusal, independent admission, information response, withdrawal, appeal and invitation permissions.
- Playwright: 28 tests passed (20 existing regression checks and 8 UI-06 browser checks) using the separately installed Chromium browser in the development workspace. Covers public programme, sign-in continuation, data-only and multi-track applications, validation, withdrawal, applicant information/appeal scenarios, reviewer filters and decisions, invitation drafts, role-specific dashboards, profile visibility preferences, and mobile overflow. Automated axe checks cover the programme, application, admitted dashboard and review queue in both light and dark themes.
- Visual review: public programme in light and mobile dark themes, dark application and contributor dashboard, light review console. No page-level JavaScript errors in the visual run; no page-level horizontal mobile overflow.
- Resolved a Next.js server-only/client import boundary, safe sign-in continuation for contribution tracks, browser test locator ambiguity, and accessible link-name mismatch. No new dependencies.

All applicants, reviewers, grants, decisions, evidence and profiles are synthetic. Application state is local to one demo session, and identity changes or refresh reset it. Independent actor workflows were validated against a common mock snapshot in unit tests, and seeded separate role scenarios in browsers; no production cross-user communication, evidence file upload, persistent storage, live invitations, admission, authorization, compute, compensation or public profile publishing exists. Review authority, operational criteria, actual eligibility and rollout remain pending. Accessibility checks are targeted smoke tests, not a WCAG compliance certificate. The project has not been verified on the founder's Mac. The existing Vite config-loader migration warning is non-blocking.

# UI-07 validation

Validated in the development workspace on 24 December 2026.

- Architecture dependency check: passed (133 TypeScript source files). ESLint, strict TypeScript, Prettier and production build passed (45 generated pages plus dynamic routes).
- Vitest: 79 tests passed (7 new research workflow tests). Includes public projection, admission and ownership constraints, cross-tenant and stale-scope rejection, project request/invitation grants, data-only collaboration, experiment author and independent reviewer transitions, finite metrics, archive locks.
- Playwright: 33 tests passed (28 existing + 5 research checks) using development Chromium. Covers guest discovery, protected route denial, join request, assigned task completion, replies, document history, creation, experiment draft transitions, seeded invitation acceptance, independent negative result, and representative light/dark/mobile automated accessibility checks.
- Visual review: desktop light directory and dark project overview, mobile dark project overview at 390px. No page errors or page-level mobile overflow. No new dependencies.

Everything is synthetic and resets on refresh or identity switch. Shared multi-user communication and actual persistence, institutional private invitations, actual data/compute, authorization, release and compensation remain unimplemented. Automated accessibility checks are representative and not a certification. Not verified on the founder's local Mac. Existing Vite migration warning is non-blocking.

GitHub PR #2's initial browser run detected transient insufficient contrast while switching to dark theme. The fix removes asynchronous theme-background transitions from shared buttons, switches and onboarding path cards (the switch thumb retains its motion). The regression test explicitly confirms the applied light/dark theme before auditing, without disabling contrast checks.

# UI-08 validation

Validated in the development workspace on 24 December 2026.

- Architecture dependency check: passed (159 TypeScript source files). ESLint, strict TypeScript, Prettier and Next.js production build passed (51 generated pages plus dynamic routes).
- Vitest: 90 tests passed (11 new dataset workflow tests). Covers visibility and scopes, grants, data-only authoring, bounded import, duplicate/conflict validation, independent review, correction/removal, publication, immutable history, withdrawal and version-specific purpose/tenant constraints.
- Playwright: 39 tests passed (33 prior tests plus 6 dataset tests) using the development Chromium browser. Covers guest discovery and access denial, no-code authoring, contribution submission, local import and dataset creation, assigned review, snapshot publication, version pinning and withdrawal, and representative light/dark/mobile accessibility.
- Visual review at 1200px: light dataset directory and dark Knowledge Studio. Dark Knowledge Studio at 390px: no page-level horizontal overflow. No page-level JavaScript errors observed in the visual run. No new dependencies.

All examples and decisions are fictional and reset on refresh or identity change. Local imports support only the bounded text-example format; real file ingestion, secure storage, rights verification, privacy scanning, production authorization, private reviewer onboarding, multi-user review, training and reward services remain pending. Historical references are preserved, not effective rights guarantees. Automated accessibility checks are representative, not a certification. The project has not been verified on the founder's Mac. Existing Vite config-loader migration warning is non-blocking.

# Connected account experience — v0.7.1

Validated in the development workspace on 24 December 2026. The UI-08 branch retains the dataset, research, contributor, registry and workspace implementation and adds the founder-approved connected customer journey.

- Architecture check: passed (168 TypeScript files). ESLint, strict TypeScript, Prettier and production build passed (51 generated pages plus dynamic routes).
- Vitest: 91 tests passed; the additional test verifies pending fictional registration, verification, workspace-linked onboarding and session reset.
- Playwright: 50 tests passed (39 regression checks and 11 new connected-experience checks). All nine journeys run from the public landing page through fresh registration, verification, onboarding, role-specific dashboard and contextual navigation. Returning seeded login, product switching, personal scripted chat, local family profile separation and accessibility in both themes/mobile also passed.
- Visual review: landing light/dark at 1200px, Personal and Cloud dark at 1200px, landing and Personal dark at 390px. Simplified the narrow landing header after inspection; no page-level JavaScript errors or horizontal overflow observed in mobile visual runs. Fixed initial test failures caused by an ambiguous enterprise heading and a closed mobile navigation drawer; full suite passed.
- No new dependencies. New accounts and changes reset on refresh or identity change; seeded login demonstrates returning accounts. Cloud and Enterprise are correctly scoped empty dashboard previews. No real authentication, database, inference, family safeguards, model or infrastructure provisioning, rewards or billing. Existing Vite config-loader warning is non-blocking; not verified on the founder's Mac.

# Entry refinement — v0.7.2

Validated in the development workspace on 24 December 2026 following founder approval of the private design review.

- Public landing, sign-in, registration, verification and onboarding styling approved for this increment. The nine paths are grouped into individuals/families, research/contributions, developers/teams, and institutions; their domain workflows, workspace mapping and permissions remain unchanged.
- Architecture (168 source TypeScript files), ESLint, strict TypeScript, Prettier, Next.js production build and all 91 existing unit tests passed.
- Playwright: 53 tests passed, including the 50 existing regression tests, all nine registration-to-workspace journeys and three new phone-width tests. The new tests cover light/dark entry screens at 390px, login at 320px, exact role coverage, keyboard radio selection, back/review transitions, scoped destination, and automated axe checks.
- The initial local Chromium launcher was missing its binary; rerunning with the existing Chromium 158 QA executable resolved the environment issue. No application regression was observed. Automated accessibility results are targeted smoke checks, not a full WCAG certification.
- No new dependencies, workspace feature development, production authentication, authorization, model inference, deployment or billing. The private browser review was a separate design artifact; the GitHub implementation uses actual Next.js routes. The founder's local Mac has not been tested.

# UI-10 and UI-11 — Labs contributor experience (v0.8.0)

Validated 24 December 2026 against the verified main baseline fb66d9b. UI-10 carries the founder-approved model registry, release-readiness, public contributor programme and discipline selection refinements in a distinct commit. UI-11 refines the admitted contributor dashboard, retaining the guest, applicant and academic experiences.

- Architecture check: passed (170 TypeScript source files). ESLint, strict TypeScript, Prettier and the Next.js production build passed.
- Vitest: 95 passed, including four new projection tests for scoped work counts, participant experiments, independent review assignments and eligible recommendations.
- Playwright: 62 passed, comprising 53 prior regression checks, a model-to-data-application test, and eight new contributor dashboard checks. All three admitted tracks were tested in light desktop and dark phone-width layouts with targeted axe audits. Guest/applicant gating, navigation to real existing preview routes, live local count updates after a draft contribution and identity reset passed.
- Reviewed representative data contributor and researcher desktop layouts in both themes. Moved the primary contribution action above topic descriptions and removed duplicate admitted dashboard navigation. Research/engineering metrics use accessible experiments and assigned pending reviews; data metrics use scoped contribution records.
- The private Vite review adapter is separate from the Next.js production build. No new package dependencies, production credentials, real model release, compute, actual admission or financial distributions are implemented. The UI-only authorization selectors are not security enforcement. The Mac workstation has not been tested. Existing non-blocking Vite config migration warning remains.

# UI-12 — Browser-Based Research & Experimentation Environment (v0.9.0)

Validated 24 December 2026 on the verified PR #5 merge baseline 2882b9d. The existing experiment routes now provide a focused browser workbench with pinned baseline and dataset metadata, a fixed illustrative notebook, parameter inspection, local session notes, and an explicit deterministic run lifecycle. Completed walkthroughs expose invented example scores and a reproducibility summary, not recorded research evidence.

- Architecture check passed (173 TypeScript source files), ESLint, strict TypeScript, Prettier and production Next.js build passed (51 static pages plus dynamic routes). No new dependencies.
- Vitest: 98 passed, including new scope/role/stage/version eligibility and deterministic start, advance, cancel, interruption and retry tests.
- Playwright: 68 passed, including the previous 62 tests and six new UI-12 end-to-end checks. Verified the direct contributor-dashboard entry, light desktop and dark 390px experience, targeted WCAG axe audits, notes and summary, cancel/interruption/retry, reviewer and data-contributor read-only views, anonymous project denial and separation from evidence recording.
- Visual review of the private application in light and dark modes found excessive project-header space. Replaced it with compact experiment navigation and moved primary run controls ahead of setup metadata; repeated the complete check/build and browser suite.
- Preview isolation is demonstrative, not production security. No Python execution, model weights, real training or inference, shared runtime, GPU allocation, charges, or official validation; notes and runs are local and discarded when leaving the scoped experiment. Existing Vite adapter warnings (client directives and static bundle size) and Vitest config migration warning are non-blocking; Mac workstation and real backend not tested.

# UI-13 — Improvement Proposals & Scientific Review (v0.10.0)

Validated 24 December 2026 against the verified PR #6 merge baseline e27158f. Approved open intelligence standards and improvement-proposal policies (FD-020, OS-04/05/07/08/09/12) guide the structured proposal and independent review preview.

- Architecture (187 TypeScript source files), ESLint, strict TypeScript, Prettier, Next.js production build (55 generated pages plus dynamic routes), and 102 Vitest tests passed. Four new repository/domain tests verify scoped visibility, stages, independence, and evidence gates.
- Playwright: all 68 prior regression tests and all six new UI-13 scenarios passed across the regression run and corrected targeted rerun. Fixed test selectors for the mobile drawer/login route and required textbox labels; there were no application failures in those reruns. Verified authoring, revision, technical triage, discussion, independent evidence validation before recommendation, confidential proposal isolation, guest denial, and targeted axe checks in light desktop and dark phone-width layouts.
- Reviewed the private browser preview visually in both themes. The proposal lifecycle, directory, review queue, evidence and attribution use existing design tokens and scoped providers. No new dependencies.
- The final preview stage is a technical recommendation, not a formal technical decision. Approval, appointments, appeals, integration/release, shared storage, production confidentiality, real scientific validation, resource allocation, payments and actual model operations remain outside this UI-only increment. No real data should be entered. The Mac workstation was not tested.

# UI-14 — Model Improvement Integration & Release Management (v0.11.0)

Validated 24 December 2026 against the verified PR #7 merge baseline f4f1ff8. Approved OS-05/07/08/09 (FD-020) guide the independent recommendation, integrated evaluation, model release review and attribution boundaries.

- Architecture (199 source TypeScript files), ESLint, strict TypeScript, Prettier, Next.js production build (57 generated pages plus dynamic routes) and 107 Vitest tests passed. Five new domain/repository tests cover positive evidence intake, role scope, common baseline/version constraints, multiple included improvements, changed pins, regression gates, independent review and simulated authorization.
- Playwright: all 79 browser tests passed in the final full run, including 74 previous tests and five new UI-14 scenarios. Verified two recommended improvements in one candidate, draft and submission, passing/failing integrated comparisons, checklist completeness, guest/ungranted denial, separate release-decision exercise, public model registry remaining unreleased, light desktop and dark mobile targeted axe checks. Updated earlier tests to target the named baseline experiment rather than rely on fixture order. Fixed a duplicate authorization feedback message observed by the browser tests and reran the complete suite.
- Visually reviewed the directory, scientific evaluation and separate release review in both light and dark themes. Improved directory spacing and regression gate status. No new package dependencies.
- Casey, Riley and newly seeded Morgan have separate explicit development-preview grants scoped to their own personal workspace. A recommendation or contributor membership is not an integration or release grant. Candidate intake excludes confidential, private/institutional and negative-result evidence, and pins shareable source revisions and versions. Identity change resets the fictional datasets; seeded records demonstrate cross-role handoffs, not real shared state. All comparison values, thresholds and review results are invented. Actual training, artifacts, integrated testing, security enforcement, committee decisions, licensing, rollback, publication and payouts remain unimplemented. The Mac workstation has not been tested.

## Account entry refinement (v0.11.1)

- Replaced the public-facing test identity selector, prefilled password, duplicate guest entry and unfinished authentication shortcuts with a focused email/password form, signup and logout. Legacy security and password reset destinations state that account services are not connected; they perform no mock security actions.
- Verified architecture, ESLint, TypeScript, Prettier, production build, all 108 Vitest tests and all 80 Playwright tests, including all nine onboarding paths, signed-out access, invalid credentials, workspace switching, light/dark accessibility smoke and mobile layout. Corrected an exact-label test locator (the required-field indicator is included in the label) and reran the full browser suite. Visually inspected both themes on the private review adapter.
- Test credentials are documented in README, not selected in the interface. New accounts and changes remain in memory only; no real authentication, tenant authorization, email or session service is implemented. No dependencies added. Backend work remains paused.

## Frontend Product Readiness Review (v0.11.2)

Review baseline: approved PR #8 merged into main at `e29a8fe25a215500897e27bbc55df46c4ad91f34` on 24 December 2026, after GitHub Frontend checks passed. GitHub's comparison against the reviewed head showed zero file differences. This is an interactive frontend review, not launch approval.

### Findings and corrections

- A native GET registry filter reloaded the real Next.js app and lost the preview identity/tenant. Replaced it with client navigation while retaining shareable URL filters and refreshed filter values on browser Back. The static review adapter previously intercepted the native form, masking this issue.
- Signed-in footer still displayed Log in and Create account while the header correctly showed Continue to account. Made footer account links session-aware.
- Opening a workspace from the directory led to administrative details rather than its product. Workspace cards now open their product; Current workspace still opens management. Details have an explicit product return link and current descriptions instead of stale milestone copy.
- Mobile navigation lacked a close control inside the drawer, keyboard dismissal and focus restoration. Added a focus-managed drawer with Escape/Tab handling and an inert background; nested workspace dialogs remain independently usable.
- Registry and model details now offer contribution application entry only to non-applicants, application tracking to applicants, and no recruitment action to admitted contributors. The workspace picker displays tenant type and role distinctly from the active product and wraps workspace names.
- Cleaned remaining customer-facing demo labels and default workspace names; account profile and empty Cloud/Enterprise screens do not promise unavailable actions. No backend, new dependencies or new business policies.

### Readiness by product

| Area                            | Evidence                                                                                                                                                                                       | Remaining frontend decision/work                                                                                                                                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry, onboarding, identity     | Landing, clean synthetic signup/login/verification, nine onboarding routes, theme and logout tested                                                                                            | Real authentication, sessions and email require backend; account profile is read-only and password reset is unavailable. Design profile/preferences and confirm initial contributor onboarding, including first-time invited users. |
| Workspace and tenant navigation | Product entry, switching, member roles, invitation exercise, viewer restrictions and denied guest routes tested                                                                                | UI selection is not authorization; validate real tenant ownership/roles, pending requests and persistence with backend.                                                                                                             |
| Labs (first launch priority)    | Public registry, scripted playground, contributor application/review, research/projects, dataset/knowledge contribution, scientific proposals and simulated candidate release review exercised | Review public model-release and invitation journey with founder, including real model artifact/license presentation and first-time contributor handoff. No actual model, compute, scientific result, rewards or publication.        |
| Personal and Family             | Scripted chat, separate fictional profile histories, nine-path routing tested                                                                                                                  | Conversation history, management of family profiles, memory/vault, agents, safeguards and privacy/portability are not yet complete UI workflows.                                                                                    |
| Cloud                           | Individual/team onboarding, scoped empty project overview and workspace/team settings tested                                                                                                   | No project/environment/service deployment workflow, infrastructure settings, templates marketplace or one-click deployment in the current Next.js application. Prior designs are not implementation.                                |
| Enterprise                      | Institutional onboarding, scoped empty Living Models screen, team/governance and settings checked                                                                                              | No Living Model creation, knowledge ingestion, training/evaluation, governance approvals, deployment or monitoring workflow.                                                                                                        |
| Cross-cutting                   | Both themes, narrow/mobile views, shared components, direct-route access states and keyboard navigation tested                                                                                 | Final vector master, production browser/device accessibility, performance/load, server authorization, security, usage metering, billing and compliance are not verified.                                                            |

### Evidence and gate

- The initial seven-case readiness suite exposed four baseline failures/flow gaps; the other three checks passed. Visual review exposed an acquisition action for already-admitted contributors and an ambiguous workspace label; an eighth regression case now covers contributor-specific registry actions. After corrections, architecture (201 source TypeScript files), ESLint, TypeScript, Prettier, Next.js production build, all 108 Vitest tests and all 88 Playwright tests passed (80 existing + eight readiness tests). Targeted automated WCAG-tagged axe checks for both themes and phone width are not a full accessibility certification.
- Recommend founder review of Labs-first scope and the corrected private preview. Prioritize a bounded account/profile and first-time contributor entry polish pass if approved. Keep Cloud/Enterprise and deeper Personal implementation explicitly separate from launch-critical Labs. Do not start Rust or merge the readiness revision without founder approval.

## UI-15A/B — Community-first public project (v0.12.0)

- Public landing page and dedicated shareable Frontier Model hub; both use the existing theme and brand tokens.
- Public planning data is independent of signed-in tenant records and synthetic Labs fixtures. No example contributor names, benchmark claims, download availability, or actual activity counts are represented as public project evidence. Existing contribution paths remain role-aware.
- Verified: `pnpm check` (108 unit tests including architecture, lint, type and formatting checks), `pnpm build`, and all 92 Playwright browser tests using a local Chromium executable. New tests exercise light desktop, dark mobile, public navigation, honest empty states, and signed-in tenant privacy.
- The project remains a frontend preview; license selection, real public records, model release and production authentication await implementation/approval. No backend scope added.
