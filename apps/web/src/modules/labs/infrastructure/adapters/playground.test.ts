import { describe, it, expect } from 'vitest';
import type { PlaygroundRequest, PlaygroundModel, PlaygroundEvent } from '@neumae/contracts';
import { createPlaygroundUseCases } from '../../application/use-cases/playground';
import type { PlaygroundRepository } from '../../application/ports/playground-repository';
import {
  initialRun,
  runReducer,
  selectPlaygroundModel,
  validateRun,
  promptPresets,
  type RunState,
} from '../../domain/playground';
import { mockPlaygroundRepository } from './mock-playground-repository';
const models: readonly PlaygroundModel[] = [
  {
    modelId: 'text-reference',
    version: '0.1',
    name: 'Text example',
    capability: 'Text',
    available: true,
  },
  {
    modelId: 'text-reference',
    version: '0.0.1',
    name: 'Text example',
    capability: 'Text',
    available: false,
  },
];
const request: PlaygroundRequest = {
  modelId: 'text-reference',
  version: '0.1',
  prompt: promptPresets[0].prompt,
  presetId: promptPresets[0].id,
  temperature: 0.7,
  maxOutputTokens: 256,
  scenario: 'success',
};
const adapter: PlaygroundRepository = {
  async *stream() {
    yield { type: 'delta', text: 'fixed sample' };
    yield { type: 'completed' };
  },
};
async function read(
  request: PlaygroundRequest,
  repository: PlaygroundRepository = adapter,
  signal = new AbortController().signal,
) {
  const events: PlaygroundEvent[] = [];
  for await (const event of createPlaygroundUseCases(repository).run(request, models, signal)) {
    events.push(event);
  }
  return events;
}
describe('playground workflow', () => {
  it('selects the exact requested version or returns unavailable', () => {
    expect(selectPlaygroundModel(models)?.version).toBe('0.1');
    expect(selectPlaygroundModel(models, 'text-reference', '0.0.1')?.available).toBe(false);
    expect(selectPlaygroundModel(models, 'unknown')).toBeNull();
  });
  it('requires valid input and supported version before adapter access', async () => {
    expect(validateRun({ ...request, prompt: ' ' }, models)?.code).toBe('INVALID_INPUT');
    expect(validateRun({ ...request, temperature: 3 }, models)?.code).toBe('INVALID_INPUT');
    expect(validateRun({ ...request, maxOutputTokens: 5000 }, models)?.code).toBe('INVALID_INPUT');
    expect(await read({ ...request, version: '0.0.1' })).toMatchObject([
      { type: 'failed', code: 'UNAVAILABLE' },
    ]);
  });
  it('streams through the injected repository and stops at terminal events', async () => {
    expect(await read(request)).toEqual([
      { type: 'delta', text: 'fixed sample' },
      { type: 'completed' },
    ]);
  });
  it('handles unexpected adapter errors and premature stream closure', async () => {
    const bad: PlaygroundRepository = {
      async *stream() {
        throw new Error('hidden internals');
      },
    };
    const incomplete: PlaygroundRepository = {
      async *stream() {
        yield { type: 'delta', text: 'partial' };
      },
    };
    expect(await read(request, bad)).toMatchObject([{ type: 'failed', code: 'DEMO_FAILURE' }]);
    expect(await read(request, incomplete)).toMatchObject([
      { type: 'delta' },
      { type: 'failed', code: 'DEMO_FAILURE' },
    ]);
  });
  it('discards events after cancellation', async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await read(request, adapter, controller.signal)).toEqual([]);
  });
  it.each([
    ['failure', 'DEMO_FAILURE'],
    ['unavailable', 'UNAVAILABLE'],
    ['limit', 'DEMO_LIMIT'],
  ] as const)('exercises mock %s state', async (scenario, code) => {
    expect(await read({ ...request, scenario }, mockPlaygroundRepository)).toMatchObject([
      { type: 'failed', code },
    ]);
  });
  it('transitions explicitly and ignores late chunks after stop', () => {
    let state: RunState = runReducer(initialRun, { type: 'start' });
    state = runReducer(state, { type: 'append', text: 'partial' });
    state = runReducer(state, { type: 'cancel' });
    expect(runReducer(state, { type: 'append', text: 'stale' })).toEqual({
      phase: 'cancelled',
      output: 'partial',
    });
    expect(runReducer(state, { type: 'reset' })).toEqual(initialRun);
  });
});
