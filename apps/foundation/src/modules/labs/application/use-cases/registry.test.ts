import { describe, expect, it } from 'vitest';
import type { Model } from '../../domain/model';
import type { ModelRepository } from '../ports/model-repository';
import { createRegistryUseCases } from './registry';
const example: Model = {
  id: 'one',
  displayName: 'Text example',
  family: 'Fixture',
  description: 'Language tests',
  version: '0.1',
  capability: 'Text',
  stage: 'Research',
  parametersLabel: 'Unknown',
  updatedOn: '2026-12-23',
  synthetic: true,
};
function adapter(models: readonly Model[]): ModelRepository {
  return {
    async list() {
      return models;
    },
    async find(id) {
      return models.find((m) => m.id === id) ?? null;
    },
  };
}
describe('registry use cases', () => {
  it('filters case-insensitively and trims query independently of infrastructure', async () => {
    const registry = createRegistryUseCases(adapter([example]));
    expect((await registry.list({ query: ' TEXT ', capability: 'All' })).models).toEqual([example]);
  });
  it('filters by capability', async () => {
    const registry = createRegistryUseCases(adapter([example]));
    expect((await registry.list({ query: '', capability: 'Code' })).models).toEqual([]);
  });
  it('preserves synthetic record marker and returns null for unknown ID', async () => {
    const registry = createRegistryUseCases(adapter([example]));
    expect((await registry.find('one'))?.synthetic).toBe(true);
    expect(await registry.find('missing')).toBeNull();
  });
  it('supports a different repository without UI changes', async () => {
    const registry = createRegistryUseCases(adapter([]));
    expect(await registry.list({ query: '', capability: 'All' })).toEqual({
      models: [],
      total: 0,
      source: 'mock',
    });
  });
});
