# NC-UX-A — Goal-first Cloud experience (preview)

This frontend-only slice implements the first guided configuration experience from [NC-00](NC-00-experience.md) without starting or modifying the backend implementation.

- Home: eight user-intent entry points, a Simple/Advanced toggle, existing workspace settings, and an honest empty projects view.
- Creation: workload requirements, performance preference, region, budget, optional provider preference, and review.
- The same draft is shown throughout the experience; budget is validated as a positive decimal USD string (maximum two fractional digits).
- Drafts are ephemeral and scoped to preview identity, active workspace and goal. No provider requests, payment, quote, allocation, file upload, deployment or persistence occurs.
- Provider choices are candidates, not live availability. Recommendations and estimates stay unavailable until backend responses exist.
- The authenticated connected-account path remains unchanged and does not expose mocked provider capability or cross-tenant data.

## Backend integration gates

Follow NC-00's contract design and the backend agent's actual versioned schemas. The frontend must not calculate authoritative prices or submit provider credentials. Before exposing this workflow to connected accounts, bind the selected workspace/project/environment to server-authorized identities, fetch catalog capabilities and eligibility, request a time-bound quote, render every charge and commitment, check funding/limits, and require an explicit idempotent deployment confirmation. Treat stale quotes, pending operations, failed provisioning and reconciliation as first-class states. Do not treat preview values as operational defaults.

## Validation

Domain unit tests cover goal selection and budget validation. Browser tests exercise preview entry, guided creation, advanced provider preference, no charge/deployment, accessibility, mobile layout and guest access. Existing workspace onboarding journeys remain supported.
