# LABS-OPS-04 — Concurrent contributor reservation regression

The disposable PostgreSQL artifact test submits four concurrent 64 MiB manifest reservations from the same contributor across two authorized tenants. Its existing small, revoked artifact remains charged. Exactly three reservations must succeed and one must return conflict; the combined tenant counters must equal the contributor counters. A second admitted contributor in the second workspace must still see no private artifacts belonging to the first contributor.

Only synthetic manifests are created; no 64 MiB payload, live bucket, provider, model or paid infrastructure is used. This is a targeted admission/accounting regression test, not a production throughput, GPU concurrency or hostile-code isolation benchmark.
