import type { CandidateCommand } from '@neumae/contracts';
import type { CandidateRepository, CandidateSnapshot } from '../ports/candidate-repository';
import { candidateRole, type CandidateEnvironment } from '../../domain/release-candidates';
export function candidateUseCases(
  repo: CandidateRepository,
  snapshot: CandidateSnapshot,
  env: CandidateEnvironment,
) {
  const records = repo.visible(snapshot, env);
  const role = candidateRole(env.actor);
  return {
    records,
    role,
    sources: role === 'integration' || role === 'evaluation' ? env.sources : [],
    detail: (id: string) => records.find((r) => r.id === id) ?? null,
    execute: (command: CandidateCommand) => repo.execute(snapshot, env, command),
  };
}
