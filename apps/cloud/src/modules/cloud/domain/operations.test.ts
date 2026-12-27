import { describe, expect, it } from 'vitest';
import {
  budgetCents,
  compareCostExamples,
  defaultCostInputs,
  validCostInputs,
} from './cost-planner';
import { exampleMetrics, filterExampleLogs, operationsHref, scopedServices } from './observability';
import { exampleProject, newProject } from './projects';

describe('fictional cost planner', () => {
  it('uses exact cents and includes recurring and initial charges', () => {
    const results = compareCostExamples(defaultCostInputs);
    expect(results[0]).toMatchObject({
      title: 'Example metered plan',
      monthlyCents: 550,
      setupCents: 0,
      firstMonthCents: 550,
      fitsBudget: true,
    });
    expect(results[1]).toMatchObject({
      monthlyCents: 1750,
      setupCents: 500,
      firstMonthCents: 2250,
    });
    expect(budgetCents('10.01')).toBe(1001);
  });
  it('uses the first month including setup for budget comparisons', () => {
    const result = compareCostExamples({ ...defaultCostInputs, budget: '20' });
    expect(result.map((x) => x.fitsBudget)).toEqual([true, false]);
    expect(
      compareCostExamples({ ...defaultCostInputs, budget: '1' }).every((x) => !x.fitsBudget),
    ).toBe(true);
  });
  it('rejects out-of-range amounts, unknown preferences and invalid decimal budgets', () => {
    for (const input of [
      { hours: '731' },
      { hours: '1.5' },
      { storage: '-1' },
      { egress: '100001' },
      { budget: '1.001' },
      { provider: 'unknown' },
    ]) {
      expect(validCostInputs({ ...defaultCostInputs, ...input })).toBe(false);
      expect(compareCostExamples({ ...defaultCostInputs, ...input })).toEqual([]);
    }
  });
  it('models different sizes and usage without treating region or provider preference as a quote', () => {
    const large = compareCostExamples({
      ...defaultCostInputs,
      size: 'Large',
      provider: 'Hetzner',
      region: 'Canada',
    });
    expect(large[0].monthlyCents).toBe(1450);
    expect(large).toEqual(compareCostExamples({ ...defaultCostInputs, size: 'Large' }));
  });
});
describe('telemetry preview', () => {
  it('filters only explicitly fictional records by severity, time and text', () => {
    expect(filterExampleLogs('Last hour', 'All', '')).toHaveLength(3);
    expect(filterExampleLogs('Last 24 hours', 'Info', 'started')).toHaveLength(1);
    expect(filterExampleLogs('Last hour', 'Info', 'started')).toEqual([]);
    expect(exampleMetrics('Last hour')).not.toEqual(exampleMetrics('Last 24 hours'));
  });
  it('filters scoped services and encodes links', () => {
    const example = exampleProject();
    const empty = newProject('private', 'Private', 'Empty project', '50')!;
    expect(scopedServices([example, empty], empty.id, 'Production')).toEqual([]);
    expect(scopedServices([example], example.id, 'Development')).toEqual([]);
    expect(scopedServices([example], example.id, 'Production')).toHaveLength(5);
    expect(operationsHref('observability', 'a b', 'Development', 's/1')).toBe(
      '/cloud/observability?project=a+b&environment=Development&service=s%2F1',
    );
  });
});
