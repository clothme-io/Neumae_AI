# NC-UX-E.03 — Usage, billing and budget preferences

Cloud frontend only. Adds Usage & billing navigation and project/infrastructure detail entry points; existing Cloud preview scope selectors validate project, environment and service context.

## Experience

- Overview: actual usage, charges and account balance explicitly unavailable. Shows the sum of selected non-example project budget preferences, not an enforceable workspace limit.
- Usage: environment/service-scoped plans and unavailable live usage; no amount inferred from saved budget preferences.
- Budgets: updates the existing temporary project budget (USD decimal) and one alert threshold preference (50%, 80% or 100%). Project-wide across environments, not per-service. Future alerts are not active. The project store retains the preference within the workspace session, and logs a preview activity; no examples are mutated. The same budget is surfaced in project details and pricing. Nothing is persisted or enforced by this UI.
- Invoices: real invoices and payment methods unavailable; no purchase, payment or download action.
- Opt-in fictional billing example: two periods, integer-cent line items for compute/storage/networking/managed services, category filtering, precise totals, illustrative budget warning and inspectable sample invoice. Example invoice is explicitly not payable; taxes/adjustments are unknown. No provider rate cards, real invoice numbers or actual charge records.

## Integration gates

Use backend-authorized workspace, project and resource scope before querying usage, rating and ledger/invoices. Keep estimated, provisional, reconciled and invoiced usage distinct; show currency, period boundaries, units, tariff revisions, freshness and adjustments. Require backend enforcement for budgets/reservations, concurrent spend, alert delivery and policy changes; a preference is not a hard cap or authorization. Use idempotent, audited budget/policy writes with permission checks. No supplier costs or sensitive credentials in customer UI. Invoice download/payment must use authorized immutable invoice identity, payment provider, applicable tax treatment and verified payable amount. Connected-account composition remains unchanged.

## Validation

Pure unit tests cover immutable budget updates, exclusion of example projects, exact integer-cent sums and threshold comparisons. Browser tests cover saving budget preferences, cross-page propagation, fictional filters and invoice inspection. No backend/shared contract changes.
