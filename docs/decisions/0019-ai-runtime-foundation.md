# BE-RT-01 — Shared AI runtime definitions, isolated execution

Status: implementation foundation only, not permission to execute user code or provision compute.

## Separation

Rust remains the Foundation and Cloud control plane (identity, tenancy, governance, accounting, orchestration). Python ML libraries belong to independent worker images, not the API process. Both surfaces may use the same immutable build recipes; Foundation and Cloud do not share credentials, databases, running kernels, writable workspace files, private model state or tenant queues. A new execution receives a new isolation boundary even within the same tenant or workspace. Only explicit, authorized publication of outputs may move data across boundaries.

The recipe catalog is `GET /api/v1/runtime/profiles` on both APIs, available without a session because it contains no identity/capacity/secret information. All recipes have `execution_enabled: false`. The Foundation and Cloud UI agents can read this via an explicitly allowlisted BFF endpoint. No provision/create/run API is included.

## Image definitions

`infrastructure/runtime` contains separate Python 3.11 profiles: scientific base (NumPy, SciPy, pandas, PyArrow, scikit-learn, Matplotlib, Jupyter kernel); PyTorch CPU; PyTorch CUDA 12.6 user-space wheels; Keras/TensorFlow CPU; JAX CPU. PyTorch profiles include Transformers, Datasets, Accelerate, PEFT, TRL and Safetensors. No one model or training method is assumed. GPU recipes require compatible host drivers and real GPU tests; no device has been provisioned and no CUDA compiler is included. Serving runtimes, custom approved dependencies and distributed training will receive separate validation. Direct dependencies are pinned initial compatibility candidates, not production release locks. Full transitive hashes, immutable base/image digests, SBOMs, scans, license review and GPU smoke tests are promotion prerequisites.

## Mandatory execution isolation gates

- Server-verified surface/tenant/workspace/execution identity. All durable data, logs, artifacts, secrets, session access and cancellation are scoped to that identity. No API/database/control-plane credentials or container socket inside sandboxes.
- Separate kernel/process/container or microVM for every execution. Never run mutually untrusted code in the same process or kernel. Use a hardened sandbox or microVM validated for hostile workloads before public execution (ordinary Docker namespaces alone are insufficient). Default-deny network, explicit outbound policy only when needed; non-root, no privilege escalation, read-only image, bounded private scratch. No shared writable package/model caches, host mounts or unrestricted package install.
- CPU, RAM, PIDs, ephemeral storage, I/O, network, wall-time and log ceilings per execution. Admission must reserve aggregate capacity and enforce per-tenant, per-workspace and surface budgets; fair scheduling, backpressure and separately reserved Foundation/Cloud capacity prevent noisy neighbors and uncontrolled cost. Host contention cannot be eliminated solely by container flags.
- For GPUs use exclusive physical device assignment across untrusted executions by default. MIG only after supported hardware/driver isolation and memory/compute quota validation. No unrestricted MPS or shared device contexts. Unsupported devices fail closed. Validate failure/recovery and resource leases before GPU availability.
- One job failure, timeout, cancellation, or OOM must terminate/reap only its sandbox; independent executions continue. Use execution-specific leases and fencing, bounded output and immutable artifact provenance, idempotent dispatch and finalization. No job code may dispatch another job directly.
- Workers must be a separately deployed execution plane with least-privilege broker/worker credentials; submit through authoritative scheduler after capacity and ownership checks. No Docker access in web APIs. Runtime transport will use separately scoped durable job queues with PostgreSQL authoritative state, not Redis/Dragonfly as authority.

## Verification and next phase

A trusted-only CI smoke launcher applies fixed Docker controls: no network, read-only filesystem, private size-bounded tmpfs, non-root UID, all capabilities dropped, no new privileges, CPU/memory/PID/FD limits and bounded logs. Tests start overlapping same-workspace and different-surface executions and verify private markers, root filesystem and network constraints, a separate failed execution and memory exhaustion. This script is not a production runner and accepts no arbitrary user code. CI builds and imports CPU profiles. GPU image and real isolation provider remain unverified. Do not communicate runtime availability until the provider, scheduler, tenant capacity and security gates pass.

BE-RT-02: authoritative scoped execution records, legal transitions, idempotency, quota/reservation accounting, cancellation, leases, broker/outbox and worker authentication. BE-RT-03: hardened runner/provider integration, per-execution artifact access, real CPU failure/escape tests, GPU exclusive allocation tests, capacity and quota stress tests. Then connect browser Labs kernels and Cloud training/inference jobs. Railway can host the existing APIs and control-plane dependencies; sandbox provider selection is a separate explicit decision. No DigitalOcean migration is part of this phase.
