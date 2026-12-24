import type { ModelReleaseDto, PlaygroundModel, RegistryModelDto } from '@neumae/contracts';
export function selectRelease(
  releases: readonly ModelReleaseDto[],
  model: RegistryModelDto,
  version?: string,
) {
  return (
    releases.find(
      (release) => release.modelId === model.id && release.version === (version ?? model.version),
    ) ?? null
  );
}
export function toPlaygroundModels(
  models: readonly RegistryModelDto[],
  releases: readonly ModelReleaseDto[],
): PlaygroundModel[] {
  return models.flatMap((model) =>
    releases
      .filter((r) => r.modelId === model.id)
      .map((release) => ({
        modelId: model.id,
        version: release.version,
        name: model.displayName,
        capability: model.capability,
        available: release.playground === 'scripted-text' && release.stage !== 'Archive',
      })),
  );
}
