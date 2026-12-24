import { describe, it, expect } from 'vitest';
import { onboardingPaths } from '@neumae/contracts';
import { draftFor, wizardReducer, paths, type WizardState } from './paths';
describe('explicit onboarding state machine', () => {
  it('cannot continue without a selected path', () => {
    const state: WizardState = { step: 'choose', draft: null };
    expect(wizardReducer(state, { type: 'next' })).toEqual(state);
  });
  it.each(onboardingPaths)('supports %s and preserves draft when navigating back', (path) => {
    const draft = draftFor(path);
    expect(paths[path].options).toContain(draft.focus);
    const configured = wizardReducer({ step: 'choose', draft }, { type: 'next' });
    expect(configured.step).toBe('configure');
    const review = wizardReducer(configured, { type: 'next' });
    expect(review.step).toBe('review');
    expect(wizardReducer(review, { type: 'back' })).toEqual(configured);
    expect(wizardReducer(review, { type: 'finish', workspaceId: 'example' })).toEqual({
      step: 'complete',
      draft,
      workspaceId: 'example',
    });
  });
  it('rejects an invalid workspace name and skip to completion', () => {
    const draft = { ...draftFor('team'), workspaceName: ' ' };
    const state: WizardState = { step: 'configure', draft };
    expect(wizardReducer(state, { type: 'next' })).toEqual(state);
    expect(wizardReducer(state, { type: 'finish', workspaceId: 'x' })).toEqual(state);
  });
});
