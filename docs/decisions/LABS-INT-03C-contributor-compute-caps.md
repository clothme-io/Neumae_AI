# LABS-INT-03C — Independent contributor compute reservations

Foundation admission now additionally requires a separately provisioned contributor capacity grant. A database trigger enforces aggregate CPU, memory, disk, GPU and active job limits for the authenticated job requester across all tenants and workspaces. It uses the existing global admission lock and counts queued, leased, running, cancelling and orphaned reservations until verified settlement. The API runtime has no grant to configure contributor limits; only a separately authorized operator may set them. An absent or zero grant fails closed.

The shared disposable runtime test now verifies missing contributor grants, quota exhaustion with spare tenant/workspace capacity, independent actors, existing cancellation, lease fencing, orphaned capacity and GPU-provider denial. The Cloud database receives no migration. The Foundation migration deliberately leaves every contributor unallocated; current development integrations must not create capacity or enable execution automatically.

This adds admission control, not a hardened Python/GPU sandbox. Actual external runtime activation still requires a verified per-job isolation boundary, tested model/dataset artifact access, provider failure containment, quota administration UI, and a real provider integration test. No paid infrastructure or deployment is involved.
