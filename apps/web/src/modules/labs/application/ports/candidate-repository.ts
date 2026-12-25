import type { CandidateCommand, ReleaseCandidate } from '@neumae/contracts';
import type { CandidateEnvironment } from '../../domain/release-candidates';
export type CandidateSnapshot = { records: ReleaseCandidate[] };
export type CandidateResult =
  | { ok: true; snapshot: CandidateSnapshot; id: string; message: string }
  | { ok: false; error: string };
export interface CandidateRepository {
  initial(): CandidateSnapshot;
  visible(s: CandidateSnapshot, env: CandidateEnvironment): ReleaseCandidate[];
  execute(s: CandidateSnapshot, env: CandidateEnvironment, c: CandidateCommand): CandidateResult;
}
