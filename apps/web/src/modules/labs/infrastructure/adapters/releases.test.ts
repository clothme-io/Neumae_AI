import { describe, it, expect } from 'vitest';
import { mockModelRepository } from './mock-model-repository';
import { mockReleaseRepository } from './mock-release-repository';
import { createReleaseUseCases } from '../../application/use-cases/releases';
import { createRegistryUseCases } from '../../application/use-cases/registry';
const useCases = createReleaseUseCases(mockModelRepository, mockReleaseRepository);
describe('versioned synthetic release documentation', () => {
  it('selects latest and archived versions without changing model identity', async () => {
    const latest = await useCases.detail('text-reference');
    expect(latest?.release.version).toBe('0.1');
    const archived = await useCases.detail('text-reference', '0.0.1');
    expect(archived?.release.stage).toBe('Archive');
    expect(archived?.release.playground).toBe('unavailable');
    expect(archived?.release.evaluations).toEqual([]);
  });
  it('returns null for inaccessible version or record', async () => {
    expect(await useCases.detail('text-reference', 'unknown')).toBeNull();
    expect(await useCases.detail('missing')).toBeNull();
    expect(await useCases.detail('vision-reference', '0.0.1')).toBeNull();
  });
  it('never represents real model availability, measured scores or approved licenses', async () => {
    for (const model of await mockModelRepository.list()) {
      const records = await mockReleaseRepository.listForModel(model.id);
      for (const release of records) {
        expect(release.synthetic).toBe(true);
        expect(release.availability).toBe('Not released');
        expect(release.license).toMatchObject({
          status: 'Pending',
          name: null,
          weightsAvailable: false,
        });
        expect(release.evaluations.every((e) => e.measuredResult === null)).toBe(true);
        expect(
          release.gates.every((g) => g.status === 'pending' || g.status === 'not-started'),
        ).toBe(true);
      }
    }
  });
  it('scopes each selected playground example to a model and version', async () => {
    const models = await useCases.playgroundModels();
    expect(models).toHaveLength(5);
    expect(models.filter((m) => m.available).map((m) => m.modelId)).toEqual([
      'text-reference',
      'code-reference',
    ]);
    expect(models.find((m) => m.modelId === 'vision-reference')?.available).toBe(false);
  });
  it('filters by release stage as well as capability', async () => {
    const registry = createRegistryUseCases(mockModelRepository);
    expect(
      (await registry.list({ query: '', capability: 'All', stage: 'Candidate' })).models.map(
        (m) => m.id,
      ),
    ).toEqual(['code-reference']);
    expect(
      (await registry.list({ query: '', capability: 'Text', stage: 'Candidate' })).models,
    ).toEqual([]);
  });
});
