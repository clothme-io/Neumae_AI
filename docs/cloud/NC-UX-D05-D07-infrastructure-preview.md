# NC-UX-D.05–D.07 — Storage, messaging and networking

Extends NC-UX-D.01–D.04 with eight additional guided plan types. The existing Cloud preview project/environment store remains the single source of truth. No backend or shared contracts changed.

| Phase | Plan types                                        | Simple preferences                                             | Advanced preferences                                               |
| ----- | ------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| D.05  | Object storage, persistent volumes, backups       | Purpose, private access or attachment intent, backup frequency | Capacity, versioning, performance, retention and recovery          |
| D.06  | Caching, messaging and queues                     | Purpose, durability and delivery intent                        | Engine, memory and message retention                               |
| D.07  | Private networks, domains and DNS, load balancing | Purpose, access, domain ownership intent                       | Addressing, isolation, record type, TTL, routing and health checks |

The catalog now has 13 configurable infrastructure items. The existing quick creation links stay compatible. Each new type uses the same Requirements → Preferences → Review workflow with strictly enumerated inputs, project/environment scoping and a USD budget preference. Switching back to Simple discards hidden advanced settings. Plan detail pages distinguish saved configuration from live objects, volumes, queues, cache keys, backups, DNS records, targets and network members. Those operational views explicitly remain unavailable.

No provider capability, storage bucket, attached disk, backup, engine, queue, DNS record, network connection, public endpoint, credential, charge or quote is generated. No domain ownership, backup target or attachment is verified. Engine and capacity names describe preferences rather than actual products or SKUs.

## Integration handoff

Backend must validate ownership, capabilities, isolation, region, cost and quotas before offering a verified priced selection. Attachment/backup targets must be authorized resource identities from the same permitted scope, not inferred from names. Domain connection requires proof of ownership; DNS, network and load-balancer changes need verified targets, authorization and explicit confirmation. Default to private and honor TLS requirements for public endpoints. Operations need idempotency, audit events, lifecycle status, metering, tenant-safe credentials and failure states. Never treat a saved plan or its budget preference as an authorized order.
