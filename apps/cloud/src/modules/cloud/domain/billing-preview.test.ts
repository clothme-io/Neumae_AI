import { describe, expect, it } from 'vitest';
import { newProject, exampleProject } from './projects';
import {
  exampleBillingTotal,
  exampleUsageLines,
  exampleBudgetStatus,
  totalProjectBudgets,
  updateBudgetPreference,
} from './billing-preview';

describe('billing preview', () => {
  it('updates the existing project budget immutably and records a preview event', () => {
    const project = newProject('p', 'Test', 'Empty project', '20')!;
    const updated = updateBudgetPreference(project, '55.25', '50');
    expect(updated).toMatchObject({
      budget: '55.25',
      budgetAlertThreshold: '50',
      services: [],
      events: [
        { description: 'Monthly budget preference updated' },
        { description: 'Project draft created' },
      ],
    });
    expect(project.budget).toBe('20');
    expect(updateBudgetPreference(updated, '55.25', '50')).toBe(updated);
    expect(updateBudgetPreference(project, '-1', '50')).toBe(project);
    const example = exampleProject();
    expect(updateBudgetPreference(example, '10', '50')).toBe(example);
  });
  it('aggregates only non-example project preferences using integer cents', () => {
    const a = newProject('a', 'A', 'Empty project', '10.01')!;
    const b = newProject('b', 'B', 'Empty project', '20.02')!;
    expect(totalProjectBudgets([a, b, exampleProject()])).toBe(3003);
  });
  it('reconciles example invoice totals to usage lines and filters without changing totals', () => {
    expect(exampleBillingTotal('Example current month')).toBe(4470);
    expect(exampleBillingTotal('Example previous month')).toBe(7440);
    expect(exampleUsageLines('Example current month', 'Compute').map((line) => line.cents)).toEqual(
      [600, 1600],
    );
    expect(exampleBillingTotal('Example current month')).toBe(4470);
  });
  it('illustrates alert threshold and budget overage separately', () => {
    expect(exampleBudgetStatus('Example current month', '80')).toMatchObject({
      budget: 5000,
      spend: 4470,
      percentage: 89,
      thresholdReached: true,
      overBudget: false,
    });
    expect(exampleBudgetStatus('Example current month', '100').thresholdReached).toBe(false);
    expect(exampleBudgetStatus('Example previous month', '100').overBudget).toBe(true);
  });
});
