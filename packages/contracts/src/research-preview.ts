import type { ContributorDiscipline } from './contributor-preview';
import type { WorkspaceScope } from './workspace-preview';

/** Synthetic UI contract; never a production authorization claim or compute request. */
export const researchVisibilities = ['public', 'community', 'private'] as const;
export type ResearchVisibility = (typeof researchVisibilities)[number];
export const researchRoles = [
  'lead',
  'researcher',
  'engineer',
  'data-contributor',
  'reviewer',
  'observer',
] as const;
export type ResearchRole = (typeof researchRoles)[number];
export const researchCategories = [
  'Architecture',
  'Efficiency',
  'Evaluation',
  'Data & languages',
  'Safety',
] as const;
export type ResearchCategory = (typeof researchCategories)[number];
export type Baseline = { id: string; version: string; label: string; capability: string };
export type ResearchOwner = {
  tenantId: string;
  workspaceId: string;
  label: string;
  kind: 'personal' | 'organization' | 'institution' | 'community';
};
export type ResearchScope = WorkspaceScope & {
  projectId: string;
  ownerTenantId: string;
  ownerWorkspaceId: string;
};
export type ResearchDraft = {
  name: string;
  description: string;
  objectives: string;
  hypothesis: string;
  evaluation: string;
  category: ResearchCategory;
  visibility: ResearchVisibility;
  baselineId: string;
  disciplines: ContributorDiscipline[];
};
export type ResearchSummary = {
  id: string;
  name: string;
  description: string;
  category: ResearchCategory;
  visibility: ResearchVisibility;
  baseline: Baseline;
  disciplines: ContributorDiscipline[];
  status: 'active' | 'archived';
};
export type ResearchMember = { identityId: string; name: string; role: ResearchRole };
export type ResearchRequest = {
  identityId: string;
  name: string;
  role: ResearchRole;
  kind: 'request' | 'invitation';
  status: 'pending' | 'accepted' | 'declined';
};
export type ResearchTask = {
  id: string;
  title: string;
  description: string;
  priority: 'Low' | 'Normal' | 'High';
  assignee: string;
  status: 'To do' | 'In progress' | 'Done';
  experimentId: string;
};
export type ResearchDiscussion = {
  id: string;
  title: string;
  body: string;
  author: string;
  replies: { author: string; body: string }[];
};
export type ResearchDocument = {
  id: string;
  title: string;
  revisions: { body: string; author: string; revision: number }[];
};
export const experimentStages = [
  'Draft',
  'Methodology defined',
  'Review requested',
  'Exploration authorized',
  'Results recorded',
  'Independent validation',
  'Validated',
  'Needs revision',
  'Negative results',
] as const;
export type ExperimentStage = (typeof experimentStages)[number];
export type Experiment = {
  id: string;
  title: string;
  hypothesis: string;
  baseline: Baseline;
  author: string;
  contributors: string[];
  methodology: string;
  dataset: string;
  metric: string;
  criterion: string;
  reviewer: string;
  baselineValue: string;
  candidateValue: string;
  results: string;
  limitations: string;
  reproduction: string;
  stage: ExperimentStage;
  history: { actor: string; stage: ExperimentStage; note: string }[];
};
export type ResearchProject = ResearchSummary & {
  owner: ResearchOwner;
  objectives: string;
  hypothesis: string;
  evaluation: string;
  members: ResearchMember[];
  requests: ResearchRequest[];
  tasks: ResearchTask[];
  discussions: ResearchDiscussion[];
  documents: ResearchDocument[];
  experiments: Experiment[];
  activity: { actor: string; message: string }[];
};
export type ExperimentDraft = Pick<
  Experiment,
  | 'title'
  | 'hypothesis'
  | 'methodology'
  | 'dataset'
  | 'metric'
  | 'criterion'
  | 'reviewer'
  | 'contributors'
>;
export type ExperimentResults = Pick<
  Experiment,
  'baselineValue' | 'candidateValue' | 'results' | 'limitations' | 'reproduction'
>;
export type ResearchCommand =
  | { type: 'create'; id: string; scope: WorkspaceScope; draft: ResearchDraft }
  | { type: 'join'; projectId: string; scope: WorkspaceScope }
  | { type: 'respond-invitation'; projectId: string; scope: WorkspaceScope; accept: boolean }
  | ({ scope: ResearchScope } & (
      | { type: 'invite'; identityId: string; role: ResearchRole }
      | { type: 'decide-request'; identityId: string; role: ResearchRole; accept: boolean }
      | { type: 'create-task'; task: Omit<ResearchTask, 'status'> }
      | { type: 'task-status'; id: string; status: ResearchTask['status'] }
      | { type: 'discussion'; id: string; title: string; body: string }
      | { type: 'reply'; id: string; body: string }
      | { type: 'document'; id: string; title: string; body: string }
      | { type: 'revise-document'; id: string; body: string }
      | { type: 'experiment'; id: string; draft: ExperimentDraft }
      | { type: 'methodology'; id: string; draft: ExperimentDraft }
      | { type: 'results'; id: string; results: ExperimentResults }
      | { type: 'advance'; id: string; next: ExperimentStage; note: string }
      | {
          type: 'settings';
          disciplines: ContributorDiscipline[];
          visibility: ResearchVisibility;
          status: ResearchSummary['status'];
        }
    ));
