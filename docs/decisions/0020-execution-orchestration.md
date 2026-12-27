# BE-RT-02 — Execution orchestration and resource reservations

Status: control-plane implementation; approval and CI pending. No provider, public compute, paid capacity or user-supplied code execution is enabled.

## Admission and API

Foundation and Cloud each apply the same execution schema to their own PostgreSQL database. The only Foundation-specific rule is that submission also requires an admitted contributor with research authorization. A verified account session, current tenant membership and explicit workspace membership are required; execution records are requester-private even within a shared workspace. The policy intentionally does not give workspace managers blanket visibility into private jobs. Membership and research permission are checked again at worker claim. Existing same-origin mutation guards still apply. No browser-facing worker or dispatcher service exists.

Both surfaces expose the following endpoints underneath the existing account boundary:

- GET and POST `/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions`.
- GET `/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}`.
- POST `/api/v1/account/tenants/{tenant}/workspaces/{workspace}/executions/{id}/cancel`.

The submitted record specifies only an idempotency UUID, catalog profile, CPU millicores, RAM MiB, scratch MiB, GPU count and maximum wall seconds. Decimal strings preserve lossless API types. No code, command, image override, model or dataset path, arbitrary network, provider credentials, financial settlement or artifact access is possible. Server-generated execution IDs are independent of idempotency keys. Same requester, scope and key with identical specifications returns the same execution; a changed specification is a conflict. Lists return at most 100 own records. Read and cancel of a foreign execution return not found.

## Resource isolation and admission

Every surface starts with **zero** capacity; each tenant and workspace needs a separately provisioned limit row. Limit checks and reservation creation share a per-surface transaction lock, preventing concurrent overbooking across tenants. Separate tenant and workspace caps limit individual consumption within the surface budget. The queue is bounded by reservation counts and a 15-minute admission deadline. No automatic borrowing of capacity across Foundation and Cloud. A production operator must reserve genuinely separate capacity for the surfaces, review quotas against physical capacity, and bound spending and frequency before enabling admission. Changes to quotas must serialize with admission by locking the surface limit row; lowering a quota does not cancel already reserved executions.

GPU counts are tracked in admission but GPU jobs **cannot be leased** in RT-02. Exclusive physical device allocation, capacity attestation and hardened execution enforcement belong to RT-03. Neither this schema nor the metadata API should be represented as available compute.

## Dispatch and recovery

- PostgreSQL creates a minimal outbox event in the same transaction as the job reservation. Operator-started `--dispatch-runtime-once` publishes a persistent ID-only notification to a durable, surface-specific RabbitMQ queue with publisher confirmations. It uses separate dispatch DB and broker configuration: `NEUMAE_{SURFACE}_EXECUTION_DISPATCH_DATABASE_URL` and `NEUMAE_{SURFACE}_EXECUTION_DISPATCH_AMQP_URL`. No publisher runs automatically in either API. A publish lease permits retry after a failure; confirmation must precede outbox acknowledgement. Duplicate delivery is expected and claim is idempotent. Dispatcher validates DB surface identity before taking an event. Broker delivery/worker-consumer loop and production queue retention settings will be verified with the selected execution provider.
- The operator must separately create the three NOLOGIN group roles `neumae_execution_dispatcher`, `neumae_execution_worker` and `neumae_execution_recovery` plus distinct LOGIN identities, then run `infrastructure/runtime/execution-role-grants.sql` against the correct database. The migration grants none of these actions to the API role. No control-plane credential belongs inside a sandbox. A worker additionally requires a registered, enabled login name. Workers are trusted execution supervisors, not user processes.
- A single lease token and authenticated worker login fences execution-specific start, heartbeat and completion. Claim binds one worker; duplicate broker messages cannot create a second lease. No reassignment on timeout. Queued cancellation settles immediately. A leased/running cancellation requests stop and holds capacity until the worker attests that the sandbox is stopped. Expired active leases become orphaned; capacity is never automatically freed or retried. Only the restricted recovery role can settle quarantined work after independently verified termination, with an incident record. Never enable recovery automation without provider-backed termination confirmation.
- Terminal settlement writes exactly one append-only allocation usage record: seconds from lease to confirmed release, multiplied by the reserved CPU, RAM, scratch and GPU quantities. This measures allocated resource time, not actual device utilization, invoice amounts, proposed Neumae markup or a financial debit. Never use unverified allocation records for customer billing. The completed Cloud pricing/usage work remains separate.

## Verification and handoff

CI tests both physical databases with zero-capacity denial, idempotency, foreign cancellation, independent job failure, single lease, stale fence, outbox acknowledgement fencing, queued/active cancellation, orphaned capacity retention and final usage. A Rust concurrent-admission test competes two real authenticated tenants against one surface slot. Runtime image definitions and container smoke tests remain separate.

BE-RT-03 needs a hardened provider/worker supervisor, actual worker consumer and reconciliation loop, verified termination/identity, per-execution storage, scoped data access, independent failure/timeout controls and exclusive GPU assignment, production capacity and broker monitoring, and load and abuse testing. No service is deployed or usage/billing activated by BE-RT-02. UI agents may plan against generated API types but must not expose an enabled Run button until runtime availability is proven. No frontend or BFF routes changed.
