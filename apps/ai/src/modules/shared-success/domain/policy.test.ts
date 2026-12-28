import { describe, expect, it } from 'vitest';
import {
  calculateShare,
  contributionCriteria,
  example,
  shareRate,
  yearWeights,
  computeTargets,
} from './policy';
describe('approved Shared Success educational calculation', () => {
  it('applies 5% EDS and the 100/60/30 weights', () => {
    expect(calculateShare(example)).toEqual({
      ok: true,
      value: { pool: 12500000, weighted: 1300, ratio: 0.001, payment: 12500 },
    });
    expect(shareRate).toBe(0.05);
    expect(yearWeights.map((y) => y.weight)).toEqual([1, 0.6, 0.3]);
    expect(contributionCriteria.reduce((sum, c) => sum + c.percent, 0)).toBe(100);
    expect(computeTargets.map((t) => t.hours)).toEqual([5, 20, 50, 200, 500]);
  });
  it('allows zero eligible surplus without promising payment', () => {
    const result = calculateShare({ ...example, eds: '0' });
    expect(result.ok && result.value.payment).toBe(0);
  });
  it('does not divide by an empty cohort or over-allocate', () => {
    expect(calculateShare({ ...example, cohort: '0' }).ok).toBe(false);
    expect(calculateShare({ ...example, cohort: '1299' }).ok).toBe(false);
  });
  it.each(['', ' ', '-1', 'Infinity', 'abc', '1e16'])('rejects invalid values %s', (eds) => {
    expect(calculateShare({ ...example, eds }).ok).toBe(false);
  });
});
