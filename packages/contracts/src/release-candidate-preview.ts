import type { Baseline } from './research-preview';
import type { WorkspaceScope } from './workspace-preview';

/** Fictional release dossier only. These are not published model versions or committee decisions. */
export const candidateStages = [
  'Draft',
  'Independent evaluation',
  'Changes required',
  'Awaiting release review',
  'Authorization simulated',
  'Held',
] as const;
export type CandidateStage = (typeof candidateStages)[number];
export const releaseChecks = [
  'Reproducible integrated evaluation',
  'Regression and compatibility',
  'Safety, privacy and security',
  'Data rights and licensing',
  'Model card and attribution',
  'Checkpoint retention and rollback',
] as const;
export type ReleaseCheck = (typeof releaseChecks)[number];
export type ReleaseSource = {
  proposalId: string;
  revision: number;
  title: string;
  projectId: string;
  experimentId: string;
  datasetVersion?: { datasetId: string; versionId: string; label: string };
  authorId: string;
  authorName: string;
  contributorIds: string[];
  scientificReviewerId: string;
  baseline: Baseline;
};
export type RegressionScenario = 'within-limits' | 'regression';
export type RegressionMetric = {
  name: string;
  unit: string;
  baseline: number;
  candidate: number;
  direction: 'higher' | 'lower';
  allowedRegression: number;
};
export type CandidateEvaluation = {
  reviewerId: string;
  metrics: RegressionMetric[];
  checks: ReleaseCheck[];
  note: string;
};
export type ReleaseCandidate = {
  id: string;
  baseline: Baseline;
  version: string;
  sources: ReleaseSource[];
  integrationOwnerId: string;
  integrationPlan: string;
  rollbackPlan: string;
  stage: CandidateStage;
  evaluation: CandidateEvaluation | null;
  decision: { reviewerId: string; outcome: 'authorize-preview' | 'hold'; note: string } | null;
  history: { stage: CandidateStage; actorId: string; note: string }[];
  synthetic: true;
};
export type CandidateCommand =
  | {
      type: 'create';
      scope: WorkspaceScope;
      id: string;
      version: string;
      sourceIds: string[];
      integrationPlan: string;
      rollbackPlan: string;
    }
  | { type: 'submit'; scope: WorkspaceScope; id: string; note: string }
  | {
      type: 'evaluate';
      scope: WorkspaceScope;
      id: string;
      scenario: RegressionScenario;
      checks: ReleaseCheck[];
      note: string;
    }
  | {
      type: 'decide';
      scope: WorkspaceScope;
      id: string;
      outcome: 'authorize-preview' | 'hold';
      note: string;
    };
