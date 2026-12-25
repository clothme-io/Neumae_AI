import type { WorkspaceScope } from './workspace-preview';
import type { ResearchOwner } from './research-preview';

/** Fictional UI contracts; not an authorized standards registry or governance API. */
export const proposalCategories = [
  'Standards',
  'Research',
  'Implementation',
  'Security',
  'Governance',
  'Informational',
] as const;
export type ProposalCategory = (typeof proposalCategories)[number];
export const proposalStages = [
  'Draft',
  'Technical triage',
  'Community discussion',
  'Accepted for exploration',
  'Implementation or experimentation',
  'Independent validation',
  'Technical recommendation',
  'Changes requested',
  'Deferred',
  'Rejected',
  'Withdrawn',
] as const;
export type ProposalStage = (typeof proposalStages)[number];
export type ProposalVisibility = 'community' | 'confidential';
export type ProposalEvidence =
  | { kind: 'experiment'; experimentId: string }
  | { kind: 'dataset'; datasetId: string; versionId: string }
  | { kind: 'concept' };
export type ProposalDraft = {
  title: string;
  category: ProposalCategory;
  visibility: ProposalVisibility;
  problem: string;
  solution: string;
  rationale: string;
  benefits: string;
  alternatives: string;
  compatibility: string;
  safety: string;
  resources: string;
  methodology: string;
  rights: string;
  limitations: string;
  evidence: ProposalEvidence;
  reviewerId: string;
};
export const scientificChecks = [
  'Methodology and comparison',
  'Reproducibility and limitations',
  'Compatibility and regression risks',
  'Rights, privacy and safety',
] as const;
export type ScientificCheck = (typeof scientificChecks)[number];
export type ProposalReview = {
  reviewerId: string;
  revision: number;
  checks: ScientificCheck[];
  rationale: string;
  outcome: ProposalStage;
};
export type ProposalRecord = {
  id: string;
  authorId: string;
  authorName: string;
  owner: ResearchOwner;
  projectId: string;
  draft: ProposalDraft;
  stage: ProposalStage;
  revision: number;
  revisions: { number: number; draft: ProposalDraft }[];
  history: {
    stage: ProposalStage;
    authorId: string;
    name: string;
    note: string;
    revision: number;
  }[];
  comments: { authorId: string; name: string; body: string; revision: number }[];
  reviews: ProposalReview[];
  recused: string[];
};
export type ProposalCommand =
  | { type: 'create'; scope: WorkspaceScope; id: string; projectId: string; draft: ProposalDraft }
  | { type: 'revise'; scope: WorkspaceScope; id: string; draft: ProposalDraft }
  | {
      type: 'transition';
      scope: WorkspaceScope;
      id: string;
      next: ProposalStage;
      note: string;
      checks: ScientificCheck[];
    }
  | { type: 'link-evidence'; scope: WorkspaceScope; id: string; evidence: ProposalEvidence }
  | { type: 'assign-reviewer'; scope: WorkspaceScope; id: string; reviewerId: string }
  | { type: 'comment'; scope: WorkspaceScope; id: string; body: string }
  | { type: 'recuse'; scope: WorkspaceScope; id: string; note: string };
