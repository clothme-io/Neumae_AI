# 0026 — Cloud deployment control plane (NC-BE-E)

**Status:** Implementation candidate; actual provisioning is disabled.

## Scope and boundaries

A deployment rehearsal is a real asynchronous control-plane operation, not a live
deployment. It validates a current accepted USD planning quote against its scoped
service, environment, project, catalog snapshot, pricing policy and tenant budget.
Only CPU app/server/virtual plans with explicit DigitalOcean or Hetzner catalog
offers are supported. Accepted quotes do not authorize spending or reserve
capacity. No provider SDK call, source-code execution, network provisioning,
billing event, infrastructure creation or user secret occurs. Full multi-service
blueprints, GPU operations, provider mutations and deletion/reconciliation are
not supported.

The Cloud API owns tenant-scoped request admission. Owners, administrators and
developers with workspace access can initiate/cancel rehearsals; viewers can
inspect them. Only owners/administrators register/revoke workspace/provider
credential metadata slots. Slots are unconfigured, not secret storage: a later
vault integration must implement short-lived scoped credentials, rotation,
revocation and secret redaction before any real provider API may be enabled.

## State and isolation

Postgres is authoritative. Admission under the existing tenant lock atomically
creates a job, fixed-code event, audit record and outbox entry. Each (creator,
service, request UUID) is idempotent for identical inputs; mutated requests are
rejected. Limits: one active job per service, three per tenant, 100 historical
jobs per service and 100 credential slots per workspace. These development
limits are not service-plan commitments. History retention policy is pending.

The Cloud-specific RabbitMQ queue `neumae.cloud.deployment-rehearsal.v1`
contains durable versioned event/deployment IDs only. At-least-once delivery is
handled by database leases and idempotent terminal acknowledgements. The
dispatcher marks the outbox published only after a mandatory confirmed publish.
The worker uses a separate DB login, session-user binding and random 60-second
fence; a duplicate active claim does not run the adapter. An expired lease can
be reclaimed (maximum three attempts). A worker result is accepted only within
its current fence and after revalidation. Cancellation immediately settles
queued/validating work because no external side effect exists. Each retry
after terminal completion requires a new request ID. The existing AI runtime
queue, execution grants and Foundation database are unchanged.

States: queued → validating → validated, blocked, failed or cancelled.
Admission and worker claim/completion recheck current workspace access, quote
state/expiry, versioned service/environment/project, price snapshot, policy,
planning budget and optional credential slot. Validated means _rehearsal
validated_, never active infrastructure.

## Disposable integration and operations

Run the usual backend migration, then create separate NOLOGIN groups
`neumae_deployment_dispatcher` and `neumae_deployment_worker`, grant dedicated
logins membership and apply `infrastructure/backend/cloud-deployment-grants.sql`
using the migration/operator account. Do not grant the roles to the API,
Foundation, research workers or each other. Broker users must have separate
scope and ACLs limited to this queue; the disposable CI broker is not a
production ACL verification.

Run these one-shot Cloud processes with separate credentials, in a supervised
schedule/service before accepting requests in a real environment:

- `neumae-cloud-api --dispatch-cloud-deployment-once` with
  `NEUMAE_CLOUD_DEPLOYMENT_DISPATCH_DATABASE_URL` and
  `NEUMAE_CLOUD_DEPLOYMENT_DISPATCH_AMQP_URL`.
- `neumae-cloud-api --work-cloud-deployment-once` with
  `NEUMAE_CLOUD_DEPLOYMENT_WORKER_DATABASE_URL` and
  `NEUMAE_CLOUD_DEPLOYMENT_WORKER_AMQP_URL`.

Do not put those URLs in source control, browser configuration or shared API
environments. An unavailable broker leaves an unpublished outbox row for
recovery; a lost worker leaves a reclaimable lease. Stop workers, revoke
dedicated logins and cancel pending rehearsals if a deployment incident occurs.
No automatic production process or Railway service is created by this change.

The integration script tests disposable SQL permissions, tenant scoping,
draft/live rejection, idempotency, quotas, cancellation, revocation, duplicate
claims, expired fences, and actual broker handoff using synthetic catalog data.
Separate worker credentials—not shared research runtime credentials—are tested.
Actual cross-tenant workload isolation requires a later provider-specific
sandbox test: the current adapter does not execute any tenant workload.

## Release gates

Before enabling real provisioning: independently verify provider adapters,
secret-vault access, external resource idempotency and reconciliation,
per-tenant/network execution isolation, usage ledger, hard spending
authorization/limits, rollback and resource deletion, audit trails and
provider-specific disposable sandbox tests. No live infrastructure or cost
commitment is authorized by this decision.
