import type {
  Baseline,
  ResearchCommand,
  ResearchProject,
  ResearchRole,
  ResearchScope,
  ResearchSummary,
  ResearchRequest,
  ContributorDiscipline,
} from '@neumae/contracts';
import type { ResearchActor } from '../../domain/research';
export type ResearchSnapshot = { projects: ResearchProject[] };
export type ResearchCandidate = {
  identityId: string;
  name: string;
  disciplines: readonly ContributorDiscipline[];
};
export type ResearchDetail = { project: ResearchProject; role: ResearchRole; scope: ResearchScope };
export type ResearchResult =
  | { ok: true; snapshot: ResearchSnapshot; message: string; projectId?: string }
  | { ok: false; error: string };
export interface ResearchRepository {
  initial(): ResearchSnapshot;
  models: readonly Baseline[];
  directory(snapshot: ResearchSnapshot, actor: ResearchActor): ResearchSummary[];
  mine(snapshot: ResearchSnapshot, actor: ResearchActor): ResearchSummary[];
  detail(snapshot: ResearchSnapshot, actor: ResearchActor, id: string): ResearchDetail | null;
  canJoin(snapshot: ResearchSnapshot, actor: ResearchActor, id: string): boolean;
  request(snapshot: ResearchSnapshot, actor: ResearchActor, id: string): ResearchRequest | null;
  candidates(snapshot: ResearchSnapshot, actor: ResearchActor, id: string): ResearchCandidate[];
  execute(
    snapshot: ResearchSnapshot,
    actor: ResearchActor,
    command: ResearchCommand,
  ): ResearchResult;
}
