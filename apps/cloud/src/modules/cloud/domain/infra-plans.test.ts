import { describe, expect, it } from 'vitest';
import {
  infraKinds,
  initialInfraPlan,
  validInfraPlan,
  switchInfraMode,
  infraSummary,
  infraHref,
  infrastructureCatalog,
  isCompute,
  isResourcePlan,
} from './infra-plans';
import { newProject, addInfraPlan, servicesIn } from './projects';

describe('infrastructure plan previews', () => {
  it.each(infraKinds)('validates %s requirements and budget', (kind) => {
    const initial = initialInfraPlan(kind);
    expect(validInfraPlan(initial)).toBe(false);
    const plan = { ...initial, name: 'Test service', budget: '25.00' };
    expect(validInfraPlan(plan)).toBe(true);
    expect(validInfraPlan({ ...plan, budget: '-1' })).toBe(false);
    expect(validInfraPlan({ ...plan, provider: 'unknown' })).toBe(false);
  });
  it('clears hidden advanced preferences when returning to simple mode', () => {
    const initial = initialInfraPlan('gpu');
    if (!isCompute(initial)) throw new Error('Expected compute plan');
    const advanced = {
      ...initial,
      mode: 'Advanced' as const,
      name: 'GPU',
      budget: '50',
      cpu: '8',
      provider: 'Hetzner',
      gpuCount: '4',
    };
    expect(validInfraPlan(advanced)).toBe(true);
    expect(validInfraPlan({ ...advanced, cpu: '99' })).toBe(false);
    const simple = switchInfraMode(advanced, 'Simple');
    expect(simple).toMatchObject({
      mode: 'Simple',
      provider: 'Recommend a provider',
      cpu: '2',
      gpuCount: '1',
      name: 'GPU',
      budget: '50',
    });
    expect(infraSummary(simple).some((row) => row.label === 'GPU count preference')).toBe(false);
  });
  it('adds only a scoped planned service, never a deployed resource', () => {
    const project = newProject('test', 'Test', 'AI application', '100')!;
    const plan = { ...initialInfraPlan('database'), name: 'Records', budget: '25' };
    const updated = addInfraPlan(project, 'plan', 'Staging', plan);
    expect(servicesIn(project, 'Staging')).toEqual([]);
    expect(servicesIn(updated, 'Production')).toEqual([]);
    expect(servicesIn(updated, 'Staging')).toMatchObject([
      { name: 'Records', goal: 'database', state: 'planned', infraPlan: plan, dependencies: [] },
    ]);
    expect(addInfraPlan(updated, 'plan', 'Staging', plan)).toBe(updated);
    expect(addInfraPlan(project, 'bad', 'Staging', { ...plan, budget: '0' })).toBe(project);
  });
  it('validates resource-specific preferences and clears hidden advanced selections', () => {
    const base = initialInfraPlan('storage');
    if (!isResourcePlan(base)) throw new Error('Expected resource plan');
    const plan = {
      ...base,
      name: 'Files',
      budget: '20',
      mode: 'Advanced' as const,
      settings: { ...base.settings, capacity: '500 GB' },
    };
    expect(validInfraPlan(plan)).toBe(true);
    expect(
      validInfraPlan({ ...plan, settings: { ...plan.settings, capacity: 'unverified' } }),
    ).toBe(false);
    expect(validInfraPlan({ ...plan, settings: { ...plan.settings, arbitrary: 'abc' } })).toBe(
      false,
    );
    const simple = switchInfraMode(plan, 'Simple');
    expect(simple).toMatchObject({ settings: { capacity: '20 GB' }, mode: 'Simple' });
    expect(infraSummary(simple).some((row) => row.label === 'Storage preference')).toBe(false);
    const project = newProject('test', 'Test', 'Empty project', '100')!;
    const updated = addInfraPlan(project, 'volume', 'Development', {
      ...initialInfraPlan('volume'),
      name: 'Disk',
      budget: '20',
    });
    expect(servicesIn(updated, 'Development')).toMatchObject([
      { goal: 'volume', state: 'planned' },
    ]);
    expect(servicesIn(updated, 'Production')).toEqual([]);
  });
  it('uses unique catalog entries and encodes context', () => {
    expect(new Set(infrastructureCatalog.map((item) => item.id)).size).toBe(13);
    expect(infrastructureCatalog.filter((item) => item.kind).map((item) => item.kind)).toEqual(
      infraKinds,
    );
    expect(infraHref('gpu', 'private id', 'Development')).toBe(
      '/cloud/infrastructure/gpu?project=private+id&environment=Development',
    );
  });
});
