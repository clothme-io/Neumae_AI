# NAI-0001 — Independent AI application and preview boundary

Status: NAI-UI-17A/B founder-approved implementation; deployment and connected operation not authorized.

## Decision

Add `apps/ai` as an independent Next.js app in the existing workspace. Use shared brand identity, existing account theme control, tokens and UI primitives. Preserve Foundation and Cloud code, account surface definitions, operational contracts and backend services. The AI-specific textual lockup uses capitalized `Neumae | AI`, per the approved prototype, without changing existing supplied assets or the other applications' lockups.

The application can build independently and run at port 3002. The target host is `https://neumae.ai`; production public navigation targets Foundation and Cloud origins, using the existing site-origin configuration in review environments. The Foundation's inbound `/login` link, DNS and deployment are deferred for coordinated cutover. Existing Foundation Labs routes remain untouched.

The private workspace design is open as a **development preview**, never an authentication or tenancy implementation. No account is created, no credentials are collected, no server-side API proxy or fake operational API is created. The authentication routes communicate the integration gate; a preview workspace link does not authorize real access. The same preview boundary holds even if other applications enable connected-account mode. No browser persistence except display theme. The route catalog contains typed presentation fixtures, not backend DTOs. URL segments support tab and example detail navigation, and unknown routes fail closed. Guided and advanced training configuration is local only; operational controls are disabled.

Shared Success calculations are educational only, separate from real accounting, payouts, authentication or operational eligibility. Approved CR-06–08 / CL-11 rates and year weights are centralized and tested. Finance-owned eligibility, rounding, approved EDS, cohort snapshots, appeals and payment data remain backend-owned. No financial action is enabled.

Server components compose public pages and workspace views; client islands provide theme, mobile navigation, filtering, educational calculation and local configuration. The architecture checker includes the new app. No shared contracts or package implementations change. Existing dependency versions are reused; the lockfile adds only the AI importer.

## Consequences

Backend integration must add explicit AI surface identity/callback/cookie configuration via a coordinated ADR, typed service adapters and tenant/actor-scoped access. Do not copy the fixture catalog into live DTOs, preserve local data across identities, or fall back to synthetic data on service errors. Each operational action must be enabled only with verified backend capability. Legacy Foundation Labs remains the source of currently connected contributor/model/artifact workflows until an authorized migration. Refer to the NAI-UI-17 handoff for remaining implementation gates.
