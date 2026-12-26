import { describe, expect, it } from 'vitest';
import { findGoal, goals, initialDraft, validBudget, validDraft } from './goals';

describe('Cloud configuration preview', () => {
  it('offers eight distinct goals and rejects unknown routes', () => {
    expect(goals).toHaveLength(8);
    expect(new Set(goals.map((goal) => goal.id)).size).toBe(8);
    expect(findGoal('database')?.title).toBe('Create a database');
    expect(findGoal('unknown')).toBeUndefined();
  });
  it('requires a positive decimal budget without floating point or currency coercion', () => {
    for (const amount of ['0', '0.00', '', '1.001', '-5', '1e2', 'NaN', '10000000', '01', '1,000'])
      expect(validBudget(amount)).toBe(false);
    for (const amount of ['0.01', '1', '50.00', '9999999.99'])
      expect(validBudget(amount)).toBe(true);
  });
  it('validates goal-specific choices and resets provider and budget in a new draft', () => {
    for (const goal of goals) {
      const draft = initialDraft(goal);
      expect(validDraft(goal, draft)).toBe(false);
      expect(validDraft(goal, { ...draft, budget: '50.00' })).toBe(true);
      expect(validDraft(goal, { ...draft, budget: '50', provider: 'Unverified' })).toBe(false);
      expect(validDraft(goal, { ...draft, budget: '50', objective: 'Other' })).toBe(false);
      expect(initialDraft(goal).budget).toBe('');
    }
  });
});
