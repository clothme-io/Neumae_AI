# 0027 — Usage metering, billing and spending controls (NC-BE-F)

**Status:** Implementation candidate, Cloud-only, explicitly non-chargeable.

## Design

The financial rehearsal ledger is separate from the existing planning quote
ledger and AI execution plane. A validated deployment rehearsal is not a live
deployment. No real provider usage is inferred from it. A Cloud workspace
owner or administrator may reserve a synthetic amount from a valid, accepted
hourly USD CPU quote for that deployment. PostgreSQL revalidates the existing
scope, price and policy versions, quote expiry, project/service/environment
versions and optional credential slot through the deployment admission gate.

- No change to the approved markup policy/defaults. The quote's provider rate,
  resource count and permitted markup basis points are frozen in the reservation.
  Customer inputs cannot supply rates, costs, usage or spending authority.
- UTC calendar month is fixed at reservation admission. An open reservation
  commits its full bound; closing retains consumed cents and frees unused
  headroom. No new event is accepted after close or after the period rolls over.
  An old open reservation remains visible in its own period and blocks another
  reservation for the same service until explicitly closed. No automatic
  expiry settlement, provider shutdown or invoice generation is implied.
- Under the established tenant advisory lock, accept only if **all** existing
  tenant, project and service caps are configured and current-month cumulative
  commitments plus the new reservation fit all three. Budget updates cannot
  reduce a configured cap below current rehearsal commitments. These are
  separate rehearsal amounts, not accepted-quote sums plus rehearsal spend;
  planning quotes and reservations are deliberately not double counted.
- A deployment can have one reservation; a service can have one open
  reservation. Idempotency conflicts are rejected. Bound history to 100
  workspace and 1000 tenant reservations per month, 1000 receipts per
  reservation. These are development limits, not paid plan commitments.
- A dedicated metering operator, assigned explicitly to a tenant, supplies
  monotonically increasing **synthetic cumulative seconds**. Immutable receipt
  rows record the delta, exact supplier and markup rate-second numerators.
  Duplicate event IDs return their original receipt; altered IDs/observations,
  backward/duplicate elapsed time, over-limit observations, and new events
  after close are rejected. The reservation and receipt update commit together.
- A separately scoped reconciliation operator can submit one immutable
  **synthetic** supplier statement amount in USD minor units after close.
  Expected supplier cents, reported supplier cents and match/discrepancy are
  visible to authorized finance readers. A mismatch never changes customer
  charges or the usage ledger. Statement corrections/workflows are pending.

## Accounting and API

Use PostgreSQL numeric arithmetic; store exact rate-second numerators
(provider hourly rate × resource quantity × elapsed seconds). Markup uses
the frozen basis-point multiplier. Divide by 3600 only for representation,
round the displayed dollar strings to 12 decimal places, and calculate
minor-unit ceilings with exact quotient/remainder. No floating-point
arithmetic or per-receipt cent rounding. The preview totals exact numerators
before rounding; individual reservation ceilings are deliberately conservative
budget commitments and may sum to a different amount than an aggregate preview.
Reconciliation expected provider cents use the same ceiling policy; actual
provider invoice rounding/currency/tax rules are not yet integrated.

Read-only UTC month summaries include authorized workspace reservation rows,
supplier cost, markup, subtotal, preview rounded total, reconciliation counts,
workspace commitment and tenant commitment. The current tenant cap is labelled
current, not a historical commitment. Other workspace rows remain hidden even
though the tenant aggregate reflects all workspaces. All endpoints require a
finance role within the selected Cloud workspace. API and generated contract
explicitly mark mode `rehearsal`, `chargeable=false` and
`spending_enabled=false`; invoice state is `preview-only`.
There is no real invoice, collection, tax, FX, credit-card data, customer
balance, payout or payment processor integration. The supplier rate is not an
actual provider invoice. Do not surface these records as real usage in connected
customer billing UI.

## Operator and release gates

Use independent NOLOGIN groups `neumae_billing_meter` and
`neumae_billing_reconciler`, separate dedicated login memberships, and
`infrastructure/backend/cloud-billing-grants.sql` after Cloud migration.
A migration/operator account explicitly assigns each tenant/purpose/login row
in `cloud_billing.operator_scopes`. Revoke the assignment and login for
offboarding. Never grant either role to API, Foundation, deployment worker or
AI research runtime logins. These restricted procedures have no public API
route or automatic production scheduler.

The disposable backend integration suite exercises the actual broker-validated
deployment fixture, tenant/workspace/role access, quote-derived rates,
idempotency, bounded usage, exact rounding, aggregate limits, cap-lowering
guards, reconciliation and operator privilege separation. No external provider
connection or transaction is performed.

Before real provisioning or billing: authenticate actual provider usage and
resource identities, validate provider-specific tenant/workload isolation,
implement atomic admission with external provisioning/rollback and shutdown,
secure credentials, verified provider statement ingestion, adjustments and
disputes, currency/taxes, invoices and payment collection, and independently
approved financial policies and end-to-end reconciliation. No cost commitment
is authorized by NC-BE-F.
