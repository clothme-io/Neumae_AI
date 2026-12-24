import type { ModelReleaseDto } from '@neumae/contracts';
export interface ReleaseRepository {
  listForModel(modelId: string): Promise<readonly ModelReleaseDto[]>;
}
