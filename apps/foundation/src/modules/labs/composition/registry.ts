import 'server-only';
import { createRegistryUseCases } from '../application/use-cases/registry';
import { mockModelRepository } from '../infrastructure/adapters/mock-model-repository';
import { createReleaseUseCases } from '../application/use-cases/releases';
import { mockReleaseRepository } from '../infrastructure/adapters/mock-release-repository';
export const registry = createRegistryUseCases(mockModelRepository);
export const releases = createReleaseUseCases(mockModelRepository, mockReleaseRepository);
