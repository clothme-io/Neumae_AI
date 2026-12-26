# 0010 — Foundation and Cloud application boundaries

Status: UI-18 implementation; production identity, deployment, legal and data boundaries remain pending.

## Decision

Keep one pnpm/Turborepo repository, with independently deployable Next.js apps at `apps/foundation` and `apps/cloud`. Retain the approved Foundation public project layout, Labs and contributor features. Cloud has distinct navigation and commercial positioning around Train, Serve and Improve, serving individuals, small businesses, startups, enterprises, governments and institutions. App-specific state providers scope preview accounts, workspaces, onboarding, and permitted continuations. Common account primitives, branding, design tokens and UI live in shared packages. Neither frontend imports feature modules from the other.

## Local review

Set both public URL variables before running development or build:

```sh
export NEXT_PUBLIC_FOUNDATION_URL=http://localhost:3000
export NEXT_PUBLIC_CLOUD_URL=http://localhost:3001
pnpm install --frozen-lockfile
pnpm dev
```

Foundation is on port 3000; Cloud is on 3001. Each supports light and dark mode. Accounts and changes are isolated in-memory previews; there is no production shared identity, cross-domain session, payment, model training or compute. Use fictional credentials only. Missing destination configuration leads to an explicit transition page, not a broken production-domain link.

## Railway review (not provisioned by this change)

Use repository root as the source for both services; the existing root start command defaults to Foundation for compatibility. Configure each service independently:

| Service    | Build                   | Start                                                                    |
| ---------- | ----------------------- | ------------------------------------------------------------------------ |
| Foundation | `pnpm build:foundation` | `pnpm --filter @neumae/foundation start --hostname 0.0.0.0 --port $PORT` |
| Cloud      | `pnpm build:cloud`      | `pnpm --filter @neumae/cloud start --hostname 0.0.0.0 --port $PORT`      |

Set NEXT_PUBLIC_FOUNDATION_URL and NEXT_PUBLIC_CLOUD_URL to the two actual review origins **before building** both services. For production, proposed origins are https://neumae.org and https://neumae.com; neumae.ai alias/redirect is pending ownership, DNS and TLS verification. No custom domains, new paid resources or backend are created here. Review both applications before proceeding to backend. Do not treat the preview-resolved workspace scopes as security boundaries: server-side authorization, independent organizational governance, real tenant isolation, audited cross-entity data-sharing agreements and authentication design are separate backend/release gates.
