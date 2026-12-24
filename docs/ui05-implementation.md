# UI-05 model registry, release and playground

| Surface                       | Route                                                   |
| ----------------------------- | ------------------------------------------------------- |
| Public registry and filters   | /labs/models                                            |
| Public model documentation    | /labs/models/text-reference                             |
| Model card                    | /labs/models/text-reference?version=0.1&tab=model-card  |
| Evaluations                   | /labs/models/text-reference?version=0.1&tab=evaluations |
| Changelog and prior snapshots | /labs/models/code-reference?version=0.1&tab=versions    |
| Licensing                     | /labs/models/code-reference?version=0.1&tab=licensing   |
| Scripted playground           | /labs/playground?model=text-reference&version=0.1       |

All records and dates are synthetic documentation examples. Not a model release. The model and version selectors link to those records; neither weights nor inference is connected. The public routes work without a demo identity.

In the playground choose a text or code example, select a sample prompt and Run preview. Stop cancels the local timed stream. Clear erases the prompt and response. Changing model versions clears the current local session. The test scenario selector exercises successful, failed, model unavailable and limit-exhausted cases. No tokens, cost or GPU usage is measured. Use fictional prompts only. The response text can be copied if the browser permits clipboard access.

The next launch-oriented milestone is UI-06: founding contributor application, researcher, engineer and data-contributor profiles and review workflow.
