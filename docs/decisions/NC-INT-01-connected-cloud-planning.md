# NC-INT-01 — Cloud connected planning workspace

The deployed Cloud application currently has an independent preview repository and a connected account shell. Preserve preview behavior, but mount a real, scoped planning surface after the existing verified workspace check when account mode is connected. The Rust Cloud service remains the source of truth for permissions, persistence, versioning and budgets. This change does not activate connected mode or deploy services.

- Requests use the existing same-origin account proxy, exact Cloud-only allowlist, surface cookies and no-store semantics. No provider or operator endpoints are exposed by this slice.
- The component is keyed by identity, tenant, workspace and role; scoped reads abort on unmount. Mutations use explicit scope and retain their request ID for retry with unchanged inputs. No browser persistent storage or preview fallback.
- Connected project list/create/update, environment and service plan create, and read-only provider/catalog, pricing policy and template directories are implemented. Provider preferences are not live provider allocations.
- The existing preview screens remain intact. Advanced quote/blueprint/rehearsal/billing controls are **not** exposed as operational until their dedicated UI bindings and review are complete. No customer provision, charge, or provider call is authorized.
- Deploy only after separately authorized isolated private backend services, identity provider, separate database roles/migration and dependency readiness gates are verified. Do not reuse ClothME or Thesi data or credentials.
- Lab is an independent repository and requires its own authenticated surface mapping rather than copying Foundation cookies. Review it after Cloud integration and test cross-surface and cross-tenant denial before enabling connected mode.

Verification: focused adapter and proxy tests cover routing isolation, disabled-account behavior, scope validation, exact budgets and payloads. Full repository build / browser checks run in CI. End-to-end connected runtime acceptance requires the actual isolated backend and verified sign-in.
