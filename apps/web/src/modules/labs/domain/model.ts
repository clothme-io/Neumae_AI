import type { RegistryFilter, RegistryModelDto } from '@neumae/contracts';
export type Model = RegistryModelDto;
export function filterModels(models: readonly Model[], filter: RegistryFilter): Model[] {
  const query = filter.query.trim().toLocaleLowerCase('en-US');
  return models.filter((model) => {
    const matchesCapability = filter.capability === 'All' || model.capability === filter.capability;
    const searchable = [model.displayName, model.description, model.family, model.version]
      .join(' ')
      .toLocaleLowerCase('en-US');
    const matchesStage = !filter.stage || filter.stage === 'All' || model.stage === filter.stage;
    return matchesCapability && matchesStage && searchable.includes(query);
  });
}
