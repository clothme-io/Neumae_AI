import type { RegistryFilter } from '@neumae/contracts';
import { filterModels } from '../../domain/model';
import type { ModelRepository } from '../ports/model-repository';
export function createRegistryUseCases(repository: ModelRepository) {
  return {
    async list(filter: RegistryFilter) {
      const models = await repository.list();
      return {
        models: filterModels(models, filter),
        total: models.length,
        source: 'mock' as const,
      };
    },
    async find(id: string) {
      return repository.find(id);
    },
  };
}
