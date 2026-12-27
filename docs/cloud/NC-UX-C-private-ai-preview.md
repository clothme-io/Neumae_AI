# NC-UX-C.01–C.04 — Private Cloud AI workspace (preview)

Founder-approved Cloud frontend slice after NC-UX-B. Existing quick goal-first configuration routes remain available; the AI workspace and project Add service actions open the detailed AI workflows. Founder scope revision: dedicated research workspaces belong in Labs, and continuous learning belongs in Enterprise Living Models. NC-UX-C.05/C.06 are removed from the Cloud UI roadmap. Cloud retains training/serving and provides infrastructure to authorized consumers. Next: NC-UX-D infrastructure and managed services.

## Experience and semantics

- The AI workspace lists training/serving plans from the existing workspace-scoped projects and environments. No independent model store, fabricated catalog or public Foundation registry access.
- Training: project/environment and name, model source preference, data source preference, objective, performance and region preference, budget, review and save plan. Model selection, data upload and training are not connected.
- Serving: project/environment and name, model source preference, private or authenticated external access, traffic, performance and region, budget, review and save plan. No endpoint, token, public access or deployment is created.
- Saved configurations appear as planned services in the existing project topology, service list, activity and AI directory. They are ephemeral and clear on scope change/reload. No charge, real job, verified status or quota is implied; unknown metrics remain unavailable.
- The explicitly opened fictional training dashboard demonstrates progress, loss, evaluation, checkpoints and log states. No model quality is inferred from training loss. No pause/cancel action or download is offered without real capability.

## Backend handoff

BE-05 Foundation registry and BE-06 artifact work are a separate public release domain. Cloud needs separately authorized customer model/artifact references, dataset references and permissions, workspace/project/environment scoped IDs, versioned capability and pricing catalogs, compatible resources, explicit quote approval and idempotency, job state and telemetry, checkpoint and evaluation evidence, and verified endpoint health and credential authorization. Server-side policy must enforce private data use, resource budgets, access and residency. Do not call Foundation registry endpoints from private Cloud.

Follow NC-00 for the operational sequence. This change adds no backend routes, contract changes, providers, billing, real training, serving, uploads or storage.

## Validation

Pure plan validation and project integration tests; browser journeys for training and serving, environment isolation, example dashboard and guest access, plus mobile accessibility checks. CI remains the merge gate.
