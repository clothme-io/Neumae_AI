import type { ResearchCommand } from '@neumae/contracts';
import type { ResearchActor } from '../../domain/research';
import type { ResearchRepository, ResearchSnapshot } from '../ports/research-repository';
export function researchUseCases(
  repository: ResearchRepository,
  snapshot: ResearchSnapshot,
  actor: ResearchActor,
) {
  return {
    models: repository.models,
    directory: repository.directory(snapshot, actor),
    mine: repository.mine(snapshot, actor),
    detail: (id: string) => repository.detail(snapshot, actor, id),
    canJoin: (id: string) => repository.canJoin(snapshot, actor, id),
    request: (id: string) => repository.request(snapshot, actor, id),
    candidates: (id: string) => repository.candidates(snapshot, actor, id),
    execute: (command: ResearchCommand) => repository.execute(snapshot, actor, command),
  };
}
