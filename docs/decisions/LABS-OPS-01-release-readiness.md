# LABS-INT-04 / LABS-OPS-01 — Release gate and controlled rollout

The Labs store must check the latest required artifact retention schema using its own restricted database login during startup. Missing schema fails closed, even when the older authentication audience migration is present. The disposable integration test temporarily renames the newest column, verifies startup refusal, restores it, and then runs the real artifact workflow.

The read-only release probe in `backend/scripts/labs-release-smoke.py` checks connected readiness, the deployed OpenAPI artifact contract, anonymous Labs denial, absence of Labs routes in Cloud, and disabled unvalidated execution profiles. An optional Labs frontend origin checks anonymous session denial and closed registration. It never follows redirects, accepts credentials, registers an account or submits a job. Usage:

```sh
python3 backend/scripts/labs-release-smoke.py --foundation <foundation-api-origin> --cloud <cloud-api-origin> --labs <labs-frontend-origin>
```

Run it against disposable APIs in CI and against the authorized deployment from an operator host with network access. This is not authenticated acceptance testing. Retain separate evidence of founder account login, contributor membership, cross-tenant denial, actual provider isolation and cancellation, backup/restore and quotas.

Release procedure: use the tested Foundation-only deployment branch, run the existing Foundation migration service first and confirm successful completion, then update the Foundation API to the same revision and confirm connected readiness. Never change Cloud source branches, credentials or deployment. Do not enable real execution, artifact storage or external contributors until actual provider and operations gates pass. No new infrastructure is created here.

OPS-02 includes a disposable PostgreSQL logical backup/restore check. It streams a custom-format dump to a new database inside the existing disposable test container, compares record/artifact counts, revocations, reservation totals and migration version, verifies unscoped runtime reads and reservation table access remain denied, and verifies quota and revocation triggers survive restore. The restored test database is removed; the CI cleanup removes the whole disposable stack after failure. No live backup has been created and object storage, restore time objectives and production recovery are still unverified.
