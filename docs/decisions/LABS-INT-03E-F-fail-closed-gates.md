# LABS-INT-03E/F — Execution and empirical evidence gates

The current trusted Docker fixture adapter is not a hostile-code sandbox. A separate external execution provider with verified VM/kernel isolation, per-job GPU context, explicit private artifact capabilities, independent environment attestation, bounded outputs/logs, verified cancellation and failure containment is still required. No paid compute or provider is configured, provisioned or enabled. Do not run untrusted contributor code on the control-plane host.

Defense in depth: Labs session execution submission is rejected at the repository and Foundation database admission function even if a future HTTP route is accidentally registered. Existing Foundation/Cloud fixture behavior and user-owned execution reads/cancellation remain unchanged. Disposable SQL smoke tests set the Labs audience with sufficient contributor, tenant and workspace limits and prove admission is denied before restoring the Foundation audience.

Proposal technical recommendations must require the currently assigned, independent, strongly authenticated reviewer and prior independent-validation stage at the DB boundary. Research and implementation recommendations remain blocked entirely until trusted execution evidence and independent replication are available. A disposable database test attempts direct SQL from an assigned reviewer and verifies rejection. Checksums alone are not evidence of scientific correctness and must not unlock a recommendation.

These are release-safety gates, not completion of 03E isolated runtime delivery, 03F empirical experimentation, or 04 live end-to-end review. Do not mark those phases complete based on these changes.
