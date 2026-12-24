import type { PlaygroundRepository } from '../../application/ports/playground-repository';
import { promptPresets } from '../../domain/playground';
const responses: Record<string, string> = {
  explain:
    'A neural network is a computational system built from connected units that transform input into output. Each connection has a weight that affects how information passes through the system.\n\nDuring training, those weights are adjusted to reduce errors on examples. A trained network can then apply its learned patterns to new inputs.\n\nEvaluation checks whether those patterns generalize reliably. A model must also be reviewed for limitations and risks before real-world use.',
  review:
    '1. Define a precise research question and explain how success will be measured.\n2. Document the data, methods and reproducibility requirements.\n3. Identify limitations, safety considerations and opportunities for independent review.',
  summarize:
    'The fictional research team agreed to document evaluation methods before undertaking a model review.',
  function:
    'function add(a: number, b: number): number {\n  return a + b;\n}\n\nExample: add(2, 3) returns 5. This fixed sample is not executed.',
  test: 'Consider tests for a valid sample address, missing local part, missing domain, whitespace and clearly invalid formatting. Keep the test cases independent of any external service.',
  'review-code':
    'Application-boundary validation makes inputs predictable before a use case processes them. Domain rules remain pure, and the authoritative backend must validate again. Test invalid inputs and valid edge cases independently.',
};
function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });
}
export const mockPlaygroundRepository: PlaygroundRepository = {
  async *stream(request, signal) {
    await delay(350, signal);
    if (signal.aborted) return;
    if (request.scenario === 'failure') {
      yield {
        type: 'failed',
        code: 'DEMO_FAILURE',
        message: 'Simulated response failure. Switch the scenario to Successful response to retry.',
      };
      return;
    }
    if (request.scenario === 'unavailable') {
      yield {
        type: 'failed',
        code: 'UNAVAILABLE',
        message: 'Simulated model unavailable. No model service is connected.',
      };
      return;
    }
    if (request.scenario === 'limit') {
      yield {
        type: 'failed',
        code: 'DEMO_LIMIT',
        message: 'Simulated preview limit reached. No compute or billing has occurred.',
      };
      return;
    }
    const preset = promptPresets.find(
      (p) => p.id === request.presetId && p.prompt === request.prompt,
    );
    const validPreset =
      preset &&
      ((request.modelId === 'text-reference' && preset.capability === 'Text') ||
        (request.modelId === 'code-reference' && preset.capability === 'Code'));
    const output = validPreset
      ? responses[preset.id]
      : 'This is a fixed demonstration of the response interface. The custom prompt was not processed by a model. Choose a sample prompt for a scripted example.';
    for (let i = 0; i < output.length; i += 20) {
      await delay(60, signal);
      if (signal.aborted) return;
      yield { type: 'delta', text: output.slice(i, i + 20) };
    }
    yield { type: 'completed' };
  },
};
