import { describe, expect, test } from 'vitest';
import { initialRunState, runLog, runProgress, runReducer } from './experiment-workspace';
describe('local research walkthrough', () => {
  test('permits one eligible run and transitions through a deterministic replay', () => {
    let s = runReducer(initialRunState, { type: 'start', mode: 'complete', allowed: false });
    expect(s).toEqual(initialRunState);
    s = runReducer(s, { type: 'start', mode: 'complete', allowed: true });
    expect(s.current?.status).toBe('queued');
    expect(runReducer(s, { type: 'start', mode: 'complete', allowed: true })).toBe(s);
    expect(runReducer(s, { type: 'advance', id: 9 })).toBe(s);
    for (const status of ['preparing', 'running', 'running', 'completed']) {
      s = runReducer(s, { type: 'advance', id: 1 });
      expect(s.current?.status).toBe(status);
    }
    expect(runProgress(s.current)).toBe(100);
    expect(runLog(s.current).at(-1)).toContain('No model was evaluated');
    expect(runReducer(s, { type: 'cancel', id: 1 })).toBe(s);
  });
  test('cancellation, interruption and retry preserve local attempt history', () => {
    let s = runReducer(initialRunState, { type: 'start', mode: 'complete', allowed: true });
    s = runReducer(s, { type: 'cancel', id: 1 });
    expect(s.current?.status).toBe('cancelled');
    expect(runReducer(s, { type: 'advance', id: 1 })).toBe(s);
    s = runReducer(s, { type: 'start', mode: 'interrupted', allowed: true });
    for (let i = 0; i < 3; i++) s = runReducer(s, { type: 'advance', id: 2 });
    expect(s.current?.status).toBe('failed');
    expect(runLog(s.current).at(-1)).toContain('No result was generated');
    s = runReducer(s, { type: 'start', mode: 'complete', allowed: true });
    expect(s.current?.id).toBe(3);
    expect(s.history.map((run) => run.status)).toEqual(['failed', 'cancelled']);
  });
});
