# ADR 0004: Public model documentation and scripted playground

Status: UI-05 preview. No production model, inference service, evaluations, release approval or license is attached.

- Preserve the public registry URLs and existing server-side repository. Add a separate release repository port and versioned synthetic documentation records. Public version/tab selectors are URL-addressable; unknown records or versions return not found. Registry filters operate on the current example record; archived history is in the version detail.
- Release documentation lists formal gates, intended uses, limitations, architecture and licensing fields. Unknown technical fields stay unknown. The invented chart values are explicitly illustrative and separate from measured evidence. No model artifacts, weights, license, actual benchmark results or approval claims are provided.
- Model and version eligibility drives the playground. Text and code examples use fixed scripted output only; multimodal and archived examples show unavailable. User-defined prompts receive a fixed interface demonstration, not an inferred response. Sample prompts are local, never submitted to a service. Temperature and token limit are recorded configuration values only; they do not change the fixed script or imply measured token usage. Failure, unavailable and limit states are synthetic.
- Inject the playground stream port at a client composition boundary, with a framework-independent run reducer and validation. Abort the running source on stop, model change/reset and unmount; discard stale chunks, and remount on identity/active scope change. Prompts/results live only in component state, not URLs, logs, analytics or persisted storage. Only the public documentation lookup uses the server repository.
- Use existing shared UI primitives and semantic tokens; no new dependencies. Navigation uses links and URL state for model detail tabs. Preserve the approved Neumae brand configuration.

## Production gates

A production release requires an actual checkpoint and artifact provenance, verified model card and architecture, documented data rights, reproducible independent evaluations and risk review, approved licensing and separate authorized release decisions. Model-specific deployment or download availability cannot be inferred from a preview stage.

The Rust service must approve the model/version access, scope authenticated requests and quotas, authorize any private data processing independently, meter actual usage, and stream validated events with cancellation and timeout support. A future live transport must not be enabled by changing preview response labels alone.

Full contributor applications and review belong to UI-06. The current contribution link enters the existing onboarding preview; it does not accept or grant contributor membership.
