import { describe, expect, it } from 'vitest';
import { initialAIPlan, validAIPlan, aiHref } from './ai-plans';
import { newProject, addAIPlan, servicesIn } from './projects';

describe('private Cloud AI plan previews', () => {
  it('requires a name and positive budget without selecting a live model', () => {
    const initial = initialAIPlan('train');
    expect(validAIPlan(initial)).toBe(false);
    const plan = { ...initial, name: 'Customer assistant', budget: '50.00' };
    expect(validAIPlan(plan)).toBe(true);
    expect(validAIPlan({ ...plan, budget: '0' })).toBe(false);
    expect(validAIPlan({ ...plan, modelSource: 'unverified model' })).toBe(false);
  });
  it('keeps training and serving preferences distinct', () => {
    const train = initialAIPlan('train');
    const serve = initialAIPlan('serve');
    expect(validAIPlan({ ...train, name: 'Training', budget: '50.00' })).toBe(true);
    expect(validAIPlan({ ...serve, name: 'Serving', budget: '25.00' })).toBe(true);
    if (serve.kind === 'serve')
      expect(
        validAIPlan({ ...serve, name: 'Serving', budget: '25.00', access: 'unauthenticated' }),
      ).toBe(false);
  });
  it('persists a configuration only in the target preview project and environment', () => {
    const project = newProject('test', 'Test', 'AI application', '100')!;
    const plan = { ...initialAIPlan('serve'), name: 'My endpoint', budget: '25.00' };
    const updated = addAIPlan(project, 'plan', 'Staging', plan);
    expect(servicesIn(project, 'Staging')).toEqual([]);
    expect(servicesIn(updated, 'Production')).toEqual([]);
    expect(servicesIn(updated, 'Staging')).toMatchObject([
      { name: 'My endpoint', goal: 'serve', state: 'planned', aiPlan: plan, dependencies: [] },
    ]);
    expect(addAIPlan(updated, 'plan', 'Staging', plan)).toBe(updated);
    expect(addAIPlan(project, 'bad', 'Staging', { ...plan, budget: '-1' })).toBe(project);
  });
  it('encodes project identifiers in the guided workflow URL', () => {
    expect(aiHref('train', 'private id', 'Development')).toBe(
      '/cloud/ai/train?project=private+id&environment=Development',
    );
  });
});
