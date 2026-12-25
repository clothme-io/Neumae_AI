import type { ProposalCommand } from '@neumae/contracts';
import type { ProposalRepository, ProposalSnapshot } from '../ports/proposal-repository';
import { accessFor, nextProposalStages, type ProposalEnvironment } from '../../domain/proposals';
export function proposalUseCases(
  repo: ProposalRepository,
  snapshot: ProposalSnapshot,
  env: ProposalEnvironment,
) {
  const records = repo.visible(snapshot, env);
  return {
    records,
    mine: records.filter((p) => p.authorId === env.actor.identityId),
    assigned: records.filter(
      (p) => accessFor(env, p).reviewer && nextProposalStages(env, p).length > 0,
    ),
    detail: (id: string) => repo.detail(snapshot, env, id),
    execute: (command: ProposalCommand) => repo.execute(snapshot, env, command),
  };
}
