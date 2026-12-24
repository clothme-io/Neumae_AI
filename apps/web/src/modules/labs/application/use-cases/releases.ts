import type { ModelRepository } from '../ports/model-repository';
import type { ReleaseRepository } from '../ports/release-repository';
import { selectRelease, toPlaygroundModels } from '../../domain/releases';
export function createReleaseUseCases(models: ModelRepository, releases: ReleaseRepository) {
  return {
    async detail(id: string, version?: string) {
      const model = await models.find(id);
      if (!model) return null;
      const history = await releases.listForModel(id);
      const release = selectRelease(history, model, version);
      return release ? { model, release, history } : null;
    },
    async playgroundModels() {
      const records = await models.list();
      const history = await Promise.all(records.map((m) => releases.listForModel(m.id)));
      return toPlaygroundModels(records, history.flat());
    },
  };
}
