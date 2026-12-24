# UI-08 — Dataset Contribution & Management (v0.7.0)

Approved scope: UI-08A–F, browser-only dataset contribution and management preview.

- A: /labs/datasets — searchable dataset directory, category/language/type/status filters, owner and visibility indicators, own datasets and contribution opportunities.
- B: /labs/datasets/new — metadata, input type, provenance and permitted purposes, workspace ownership and visibility; no-code Knowledge Studio and bounded local CSV/JSON/JSONL import.
- C: /labs/datasets/[id] — dataset overview, published examples, Knowledge Studio, versions and scoped research usage. Contributions include original samples, corrections and removal requests, source/rights declarations and attributed status history.
- D: /labs/datasets/contributions and /labs/datasets/review — author drafts, structural validation, withdrawal, independent assigned reviewer decisions (approve, request revision, reject or quarantine) and clear status/reasons.
- E: Dataset owners publish approved records as immutable version snapshots with lineage, change counts and allowed-purpose intersection; version withdrawal and archive block new selection. Research links a specific eligible version and authorized use. Previous references remain historical; unusable references block forward preview experiment execution and result recording.
- F: Clean Architecture module, domain rules, contracts, repository adapter, shared accessible form components, themed responsive screens and scoped unit/browser tests. See ADR 0007.

## Demo scenarios

1. Guest: browse public dataset metadata and explicitly published sample records; protected content and mutations are denied.
2. Jordan Lee (data contributor): find Mathematical reasoning via contribution opportunities, create a fictional math Q&A, declare its source and rights, save a draft and submit; try the built-in CSV/JSON sample import. Review the seeded contribution status and propose a correction to a published record.
3. Riley Park (assigned dataset reviewer): open the independent-review queue and decide the seeded Mathematical reasoning example with a reason. Only reviewers with an explicit dataset grant can decide, and not on contributions they authored.
4. Casey Chen: switch to Research Collective, manage Mathematical reasoning, publish the seeded independently approved sample as a successor to v1 and inspect attribution/lineage. Create or edit an eligible research experiment and pin the exact dataset version and purpose. Withdraw a version and inspect the preserved reference and restrictions.
5. Casey Chen: switch to Atlas Institute, then select Explore Labs in the workspace picker for institutional-private records; switching away removes access. Public data with an authorized purpose can be referenced by an eligible private project; unrelated restricted data cannot cross tenant/project boundaries.

All examples are fictional. Changes are in memory and reset on identity change, sign-out or refresh. Independent multi-actor transitions are tested against a common mock snapshot; seeded role scenarios allow separate browser exploration. Private reviewer grant onboarding is not yet connected; private datasets can be drafted, but publication requires a separate eligible reviewer. There is no actual file upload, live storage, licensing determination, data scanning, multi-user collaboration, production authorization, model training, compensation or public release. Import accepts only synthetic input/output/explanation examples, up to 64 KiB and 25 records, for local preview. UI-09 will connect evidence to improvement proposals.
