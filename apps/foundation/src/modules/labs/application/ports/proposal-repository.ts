import type { ProposalCommand, ProposalRecord } from '@neumae/contracts';
import type { ProposalEnvironment } from '../../domain/proposals';
export type ProposalSnapshot = { records: ProposalRecord[] };
export type ProposalResult =
  | { ok: true; snapshot: ProposalSnapshot; message: string; id: string }
  | { ok: false; error: string };
export interface ProposalRepository {
  initial(): ProposalSnapshot;
  visible(snapshot: ProposalSnapshot, env: ProposalEnvironment): ProposalRecord[];
  detail(snapshot: ProposalSnapshot, env: ProposalEnvironment, id: string): ProposalRecord | null;
  execute(
    snapshot: ProposalSnapshot,
    env: ProposalEnvironment,
    command: ProposalCommand,
  ): ProposalResult;
}
