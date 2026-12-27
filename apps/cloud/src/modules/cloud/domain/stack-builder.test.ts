import { describe, expect, it } from 'vitest';
import {
  buildStackBlueprint,
  initialStackPreferences,
  stackPricePreview,
  stackRecipes,
  toggleStackComponent,
} from './stack-builder';
import { addStackDraft, exampleProject, newProject } from './projects';
const prefs = { ...initialStackPreferences('kubernetes-backend', '100'), name: 'Production API' };
describe('stack blueprint planning', () => {
  it('builds both recipes as acyclic and uniquely keyed dependency graphs', () => {
    for (const r of stackRecipes) {
      const blueprint = buildStackBlueprint({
        ...initialStackPreferences(r.id, '100'),
        name: 'Backend',
      })!;
      expect(blueprint.defaultMarkup).toBe(r.defaultMarkup);
      const keys = new Set<string>();
      for (const node of blueprint.nodes) {
        expect(keys.has(node.id)).toBe(false);
        expect(node.dependencies.every((d) => keys.has(d))).toBe(true);
        keys.add(node.id);
      }
      expect(keys.has('hpa')).toBe(r.id === 'kubernetes-backend');
    }
  });
  it('adds a queue with a worker and removes a worker with its queue', () => {
    const without = toggleStackComponent(prefs.optional, 'queue');
    expect(without).not.toContain('worker');
    expect(without).not.toContain('queue');
    const restored = toggleStackComponent(without, 'worker');
    expect(restored).toContain('worker');
    expect(restored).toContain('queue');
    expect(buildStackBlueprint({ ...prefs, optional: ['worker'] })).toBeUndefined();
    expect(buildStackBlueprint({ ...prefs, optional: ['cache', 'cache'] })).toBeUndefined();
  });
  it('validates pricing preferences and preserves exact selected markup', () => {
    expect(buildStackBlueprint({ ...prefs, markupPreference: '9.99' })).toBeUndefined();
    expect(buildStackBlueprint({ ...prefs, provider: 'unknown' })).toBeUndefined();
    expect(buildStackBlueprint({ ...prefs, monthlyBudget: '-5' })).toBeUndefined();
    const plan = buildStackBlueprint({ ...prefs, markupPreference: '10' })!;
    expect(plan.preferences.markupPreference).toBe('10');
    expect(plan.defaultMarkup).toBe('25');
    expect(stackPricePreview('100', '25', '120')).toEqual({
      providerCents: 10000,
      feeCents: 2500,
      totalCents: 12500,
      fitsBudget: false,
    });
    expect(stackPricePreview('100', '10', '120')?.fitsBudget).toBe(true);
    expect(stackPricePreview('100', '9', '120')).toBeUndefined();
  });
  it('stores a complete immutable blueprint separately from actual or planned services', () => {
    const project = newProject('p', 'Project', 'Empty project', '100')!;
    const updated = addStackDraft(project, 'stack', 'Development', prefs);
    expect(updated.services).toEqual([]);
    expect(updated.stackDrafts?.[0]).toMatchObject({
      id: 'stack',
      environment: 'Development',
      defaultMarkup: '25',
      preferences: { name: 'Production API', markupPreference: '25' },
    });
    expect(project.stackDrafts).toBeUndefined();
    expect(addStackDraft(updated, 'stack', 'Production', prefs)).toBe(updated);
    const example = exampleProject();
    expect(addStackDraft(example, 'stack', 'Production', prefs)).toBe(example);
  });
});
