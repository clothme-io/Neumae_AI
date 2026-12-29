# LABS-INT-03D — Terminal revocation and retention boundary

The database enforces the allowed manifest state transitions and prevents changes to upload progress once a version is verified, failed or revoked. Revocation is irreversible and records its first observed timestamp; repeating it does not extend retention. Previously revoked artifacts have unknown revocation time until an authorized repeat revocation establishes a conservative timestamp.

No automatic deletion or quota refund is introduced. A provider-specific operator process must verify deletion of all deterministic chunk keys, including orphaned uploads, versions, replicas and retained copies, before any capacity may be returned. Until then, both contributor and tenant reservations remain charged. The disposable database test attempts to resurrect a revoked artifact as the runtime role and verifies the reservation remains charged. No actual provider or physical deletion is claimed.
