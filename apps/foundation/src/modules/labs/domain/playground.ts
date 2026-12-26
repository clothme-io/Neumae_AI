import type {
  PlaygroundFailureCode,
  PlaygroundModel,
  PlaygroundRequest,
  PlaygroundScenario,
} from '@neumae/contracts';
export const promptPresets = [
  {
    id: 'explain',
    capability: 'Text',
    title: 'Explain a concept',
    prompt: 'Explain what a neural network is in three short paragraphs.',
  },
  {
    id: 'review',
    capability: 'Text',
    title: 'Evaluate an idea',
    prompt: 'List three considerations when reviewing a research proposal.',
  },
  {
    id: 'summarize',
    capability: 'Text',
    title: 'Summarize text',
    prompt:
      'Summarize this fictional note: A research team agreed to document all evaluation methods before reviewing a model.',
  },
  {
    id: 'function',
    capability: 'Code',
    title: 'Write a function',
    prompt: 'Show a simple TypeScript function that adds two numbers.',
  },
  {
    id: 'test',
    capability: 'Code',
    title: 'Plan tests',
    prompt: 'Suggest unit test cases for a function that validates an email address.',
  },
  {
    id: 'review-code',
    capability: 'Code',
    title: 'Review code',
    prompt: 'Explain why input validation belongs at an application boundary.',
  },
] as const;
export const scenarios: readonly { value: PlaygroundScenario; label: string }[] = [
  { value: 'success', label: 'Successful response' },
  { value: 'failure', label: 'Simulated error' },
  { value: 'unavailable', label: 'Model unavailable' },
  { value: 'limit', label: 'Preview limit reached' },
];
export function modelKey(model: { modelId: string; version: string }) {
  return model.modelId + ':' + model.version;
}
export function selectPlaygroundModel(
  models: readonly PlaygroundModel[],
  id?: string,
  version?: string,
) {
  if (id) {
    return models.find((m) => m.modelId === id && (!version || m.version === version)) ?? null;
  }
  return models.find((m) => m.available) ?? models[0] ?? null;
}
export function validateRun(
  request: PlaygroundRequest,
  models: readonly PlaygroundModel[],
): { code: PlaygroundFailureCode; message: string } | null {
  const model = models.find((m) => modelKey(m) === modelKey(request));
  if (!model?.available)
    return {
      code: 'UNAVAILABLE',
      message: 'The selected example does not support the scripted playground.',
    };
  if (
    !request.prompt.trim() ||
    request.prompt.length > 2000 ||
    !Number.isFinite(request.temperature) ||
    request.temperature < 0 ||
    request.temperature > 2 ||
    !Number.isInteger(request.maxOutputTokens) ||
    request.maxOutputTokens < 64 ||
    request.maxOutputTokens > 1024
  )
    return {
      code: 'INVALID_INPUT',
      message: 'Enter a fictional prompt of 1–2,000 characters and valid preview parameters.',
    };
  if (!scenarios.some((s) => s.value === request.scenario))
    return { code: 'INVALID_INPUT', message: 'Choose a valid preview scenario.' };
  return null;
}
export type RunState =
  | { phase: 'idle'; output: '' }
  | { phase: 'running' | 'completed' | 'cancelled'; output: string }
  | { phase: 'failed'; output: string; code: PlaygroundFailureCode; message: string };
export type RunAction =
  | { type: 'start' }
  | { type: 'append'; text: string }
  | { type: 'complete' }
  | { type: 'cancel' }
  | { type: 'fail'; code: PlaygroundFailureCode; message: string }
  | { type: 'reset' };
export const initialRun: RunState = { phase: 'idle', output: '' };
export function runReducer(state: RunState, event: RunAction): RunState {
  if (event.type === 'reset') return initialRun;
  if (event.type === 'start' && state.phase !== 'running') return { phase: 'running', output: '' };
  if (state.phase !== 'running') return state;
  switch (event.type) {
    case 'append':
      return { ...state, output: state.output + event.text };
    case 'complete':
      return { phase: 'completed', output: state.output };
    case 'cancel':
      return { phase: 'cancelled', output: state.output };
    case 'fail':
      return { phase: 'failed', output: state.output, code: event.code, message: event.message };
    default:
      return state;
  }
}
