# LABS-INT-02 — Independent Labs authentication

Labs is a distinct application audience within the Foundation data plane. Foundation remains authoritative for identity, contributor membership and tenant/workspace records. Cloud stays physically and logically separate.

- The optional Foundation Labs router (`/labs/api/v1/account`) uses a separately configured confidential OIDC client, exact origin and independent host-only cookies, not Foundation cookies. PKCE, nonce, verified email, CSRF checks and the existing server-side permission checks remain mandatory.
- Apply the additive Foundation migration 0010 before enabling the Labs router. The existing Foundation audience is the default for the previous deployed binary; new Lab flow/session digests are domain separated, and restrictive transaction-local RLS independently bounds flow consumption, session reads and revocation. No Cloud migration is required.
- The initial route allowlist supports account identity, session management, onboarding, scoped workspace lookup and self-service contributor application/profile. It does not expose contributor governance review, release, billing or execution operations.
- Set `NEUMAE_LABS_AUTH_ENABLED=true` only after the migration and after separately configuring the Labs OIDC issuer, client ID, secret, public origin and strong ACR. Registration is deliberately disabled. Never commit actual deployment secrets, addresses or private network details.
- Tests cover cross-audience token and login-flow replay, identity continuity, session enumeration and revocation. Enable connected UI only after backend readiness and live smoke tests. New workspaces and approved contributor membership do not confer model, data, runtime, compensation or review authority.
