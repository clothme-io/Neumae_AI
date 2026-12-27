# NC-UX-E.01–E.02 — Observability and pricing explorer

Cloud frontend only; no backend, provider or shared contract changes. New routes are accessible through the Cloud navigation, project workspace and infrastructure plan detail, with explicit workspace/project/environment/service context. Temporary state resets on scope changes. The connected account composition remains unchanged.

## E.01 Observability

- Overview of scoped service plans with actual health and alerts explicitly unavailable.
- Metrics, logs, traces and alerts tabs; no monitoring connection or notification action is enabled.
- Opt-in fictional dashboard independent of the selected customer service, with sample time range, CPU/memory trends, severity/text filtering, span inspection and example alert.
- Real telemetry needs authenticated source attribution, resource identity, time range and server-side isolation. Do not present missing data as zero or healthy. Use paginated log/trace queries and redact sensitive content before rendering.

## E.02 Pricing & cost explorer

- Goal-first workload, size, region and monthly budget preferences. Advanced mode adds possible provider preference and illustrative monthly compute/storage/transfer quantities. Scoped plan/project budget is a starting preference.
- Real recommendation and quote unavailable. Opt-in fictional metered and monthly scenarios teach recurring/one-time costs, budget comparison and residual billing.
- Rate fixtures are arbitrary integer cents; not supplier prices or a pricing engine. Calculation uses checked input limits and integer cents; no FX, tax, margin, live capacity, fees or guaranteed cost claims. The first-month budget comparison includes setup. Simple mode resets hidden advanced usage/provider inputs.
- No purchase, reservation, deployment, payment or quote acceptance.

## Integration boundary

Use NC-00 pricing contracts and backend-authorized recommendations when available. Compare offers only with verified workload compatibility, region/residency, capacity timestamps, supplier terms, currency, billing minimums, setup and ongoing/residual charges. Show quote expiry, conditions, complete cost breakdown, taxes/unknown fees and budget exposure; require explicit confirmation using the backend. Replace fictional examples only with independently verified data. Do not expose confidential provider costs or margin rules. Metering and billing UI are NC-UX-E.03, provider marketplace E.04 and templates E.05.
