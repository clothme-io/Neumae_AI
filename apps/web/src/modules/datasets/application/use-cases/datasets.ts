import type { DatasetCommand } from '@neumae/contracts';
import type { DatasetActor, DatasetProjectPort } from '../../domain/dataset';
import type { DatasetRepository, DatasetSnapshot } from '../ports/dataset-repository';
export function datasetUseCases(
  repo: DatasetRepository,
  s: DatasetSnapshot,
  a: DatasetActor,
  p: DatasetProjectPort,
) {
  return {
    directory: repo.directory(s, a, p),
    mine: repo.mine(s, a, p),
    contributions: repo.contributions(s, a, p),
    reviews: repo.reviews(s, a, p),
    projects: p.projects(),
    detail: (id: string, v?: string) => repo.detail(s, a, p, id, v),
    candidates: (id: string) => repo.candidates(s, a, p, id),
    options: (projectId: string, experimentId: string) =>
      repo.options(s, a, p, projectId, experimentId),
    links: (projectId: string, experimentId: string) =>
      repo.links(s, a, p, projectId, experimentId),
    execute: (command: DatasetCommand) => repo.execute(s, a, p, command),
  };
}
