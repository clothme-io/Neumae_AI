import type { Model } from '../../domain/model';
export interface ModelRepository {
  list(): Promise<readonly Model[]>;
  find(id: string): Promise<Model | null>;
}
