# NC-UX-D.01–D.04 — Infrastructure preview

Cloud frontend only; uses the same temporary, workspace-scoped project and environment state as NC-UX-B/C.

| Phase | Experience                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| D.01  | Searchable Infrastructure catalog with Compute, Data and Networking categories, project/environment filters and scoped plans. |
| D.02  | Virtual server, GPU and bare-metal configuration plans.                                                                       |
| D.03  | Application type, source and access preferences; advanced instance preference.                                                |
| D.04  | Database engine, workload, backup and advanced storage preferences.                                                           |

All five categories of plan use Requirements → Preferences → Review. Simple mode keeps technical sizing hidden; Advanced exposes provider and resource preferences only, not verified offerings. Switching back to Simple resets hidden advanced fields. Monthly budget is a positive USD preference, not an enforceable cap or quote. The review explicitly shows no selected provider, verified capacity or authorized charges. Saved plans appear in the existing project topology and infrastructure list. The existing quick-add workflow remains available; storage and cache use it until their full dedicated flows. Messaging, networking, DNS, load balancing and backups are catalog-only for now.

Detail views show saved configuration and explicitly unavailable live connections, usage, operations and database backups. No provider API, backend, billing, credentials, or provisioning calls were added. Refresh or workspace changes clear the preview state per the existing identity model.

## Backend integration boundary

Replace temporary state with authorized scope-aware APIs when the backend contracts are approved. Resolve supported SKU/region/OS/engine combinations, capacity, residency, quote expiry, total cost and budget enforcement server-side. Any paid deployment requires explicit quote review and authorized confirmation; never treat a plan or provider preference as an order. Connections and backups require authorization and verified provisioned resource identity. Do not use client-only scope checks as a security boundary.
