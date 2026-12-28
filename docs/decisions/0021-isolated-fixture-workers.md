# BE-RT-03 — Isolated execution worker foundation

Status: implementation for trusted, disposable CPU fixtures only. The public runtime catalogue remains disabled. No user code, credentials, customer dataset, persistent notebook, model weight or external GPU provider is admitted by this worker.

## Worker and provider boundary

The Rust API binary has a separate operator-invoked process mode `--work-runtime-fixtures`. It has no HTTP listener and requires independent surface-specific worker database and RabbitMQ URLs and `NEUMAE_{SURFACE}_EXECUTION_WORKER_MODE=trusted-disposable-fixtures`. The API never receives Docker credentials. Deploy no worker on either API host. The mode is solely for disposable local/CI hosts with a local Docker socket; it is **not** a production sandbox.

The worker checks the database identity, receives bounded ID-only messages with manual ACK and claims the exact execution through an independent registered DB login. A fixture must be explicitly approved in a private table by the migration/operator identity. The fixture role can neither use the normal claim function nor read private tables. The worker stops on an unapproved/ambiguous claim instead of losing the message. Duplicate notifications for already-claimed/terminal jobs cannot start new work. Each process serially supervises one lease; separate workers can operate concurrently.

The provider port supports creation, start, status and verified destruction. The Docker fixture adapter only accepts fixed source-coded fixtures and locally built CPU profile tags, resolves an image ID, never pulls images, never forwards the host environment to containers, and has no configurable command, network, volume, device or entrypoint supplied by a customer. It enforces resource and process limits, non-root, read-only root, private scratch and no network. Scratch is per execution and removed on termination. stdout/stderr are deliberately not retained. Production immutable-image promotion, provenance, stronger VM-backed isolation, actual device assignment and provider admission are future gates. Do not share a host kernel across hostile workloads; fixture containers use an ordinary Docker development host and are not suitable for contributors.

The process polls state fenced by worker login and lease token. Cancellation destroys this exact sandbox and confirms absence before settlement. Uncertain creation, provider outage, lease expiry, uncertain destruction and worker interruption retain the reservation for quarantine/recovery. A successful Docker query confirming absence is appropriate only for a trusted disposable fixture host; real provider recovery requires independent attestation. No sandbox secret or raw output is recorded or returned to the browser.

## Private timeline and monitoring

A requester-private timeline endpoint returns up to 100 state/date events, without operator incident reasons, lease tokens or stdout. Existing detail returns allocation seconds plus requested capacity. Measured CPU/GPU utilization, model training metrics, raw logs, artifact binding/export and durable dataset access are not implemented. Do not fabricate these fields, bill allocation time or enable “Run” in either product.

## Validation and deployment gate

Run both independent DB migrations; tests cover dedicated worker permissions, concurrent actual Docker fixtures, one failure not affecting another, cancellation and private timelines. The provider test denies user-controlled scripts, GPU and host mounts. Existing runtime smoke tests retain concurrent OOM and isolation verification. Neither public contributor execution nor production Cloud worker deployment is approved: a provider with verified strong isolation and node/device/surface capacity, explicit authorization of immutable inputs and artifact storage, validated cancellation/reconciliation, security/load tests, operational policies and operator approval is required. Railway remains the development control plane, not an untrusted-code execution host.
