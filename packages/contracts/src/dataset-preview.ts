import type { WorkspaceScope } from './workspace-preview';
import type { ResearchScope, ResearchOwner } from './research-preview';

/** UI-only fictional dataset contracts. No production ingestion or rights adjudication. */
export const datasetVisibilities = [
  'public',
  'community',
  'project',
  'private',
  'institutional-private',
] as const;
export type DatasetVisibility = (typeof datasetVisibilities)[number];
export const datasetCategories = [
  'Mathematics',
  'Science',
  'Languages',
  'Engineering',
  'Humanities',
  'General knowledge',
] as const;
export type DatasetCategory = (typeof datasetCategories)[number];
export const datasetKinds = [
  'Question and answer',
  'Instruction and response',
  'Translation',
  'Classification',
  'Correction',
  'Reasoning example',
  'Human evaluation',
  'Preference feedback',
] as const;
export type DatasetKind = (typeof datasetKinds)[number];
export const datasetUses = ['evaluation', 'training'] as const;
export type DatasetUse = (typeof datasetUses)[number];
export type DatasetRole = 'owner' | 'contributor' | 'reviewer' | 'viewer';
export type DatasetGrant = {
  identityId: string;
  name: string;
  role: Exclude<DatasetRole, 'owner'>;
};
export type DatasetScope = WorkspaceScope & {
  datasetId: string;
  ownerTenantId: string;
  ownerWorkspaceId: string;
};
export type DatasetDraft = {
  name: string;
  description: string;
  category: DatasetCategory;
  language: string;
  kind: DatasetKind;
  visibility: DatasetVisibility;
  projectId: string;
  permittedUses: DatasetUse[];
  open: boolean;
};
export type DatasetExample = {
  input: string;
  output: string;
  explanation: string;
  source: string;
  rights: 'original' | 'authorized';
  permittedUses: DatasetUse[];
};
export type DatasetRecord = DatasetExample & {
  id: string;
  contributorId: string;
  contributorName: string;
  contributionId: string;
};
export const contributionStatuses = [
  'Draft',
  'Submitted',
  'Independent review',
  'Changes requested',
  'Approved',
  'Rejected',
  'Quarantined',
  'Withdrawn',
] as const;
export type ContributionStatus = (typeof contributionStatuses)[number];
export type DatasetContribution = {
  id: string;
  datasetId: string;
  authorId: string;
  authorName: string;
  operation: 'add' | 'replace' | 'remove';
  targetId: string;
  baseVersionId: string;
  example: DatasetExample;
  reviewerId: string;
  status: ContributionStatus;
  history: { actorId: string; actorName: string; status: ContributionStatus; note: string }[];
  includedIn: string;
};
export type DatasetVersion = {
  id: string;
  number: number;
  previousId: string;
  summary: string;
  records: DatasetRecord[];
  contributionIds: string[];
  permittedUses: DatasetUse[];
  status: 'Published' | 'Withdrawn';
  withdrawalReason: string;
};
export type Dataset = DatasetDraft & {
  id: string;
  owner: ResearchOwner;
  ownerId: string;
  grants: DatasetGrant[];
  versions: DatasetVersion[];
  contributions: DatasetContribution[];
  archived: boolean;
};
export type DatasetSummary = Pick<
  DatasetDraft,
  | 'name'
  | 'description'
  | 'category'
  | 'language'
  | 'kind'
  | 'visibility'
  | 'permittedUses'
  | 'open'
> & {
  id: string;
  versionId: string;
  versionNumber: number;
  recordCount: number;
  status: 'Draft' | 'Published' | 'Archived' | 'Withdrawn';
};
export type DatasetVersionSummary = Pick<
  DatasetVersion,
  'id' | 'number' | 'previousId' | 'summary' | 'permittedUses' | 'status' | 'withdrawalReason'
> & { recordCount: number; changes: { added: number; modified: number; removed: number } };
export type DatasetReference = {
  datasetId: string;
  versionId: string;
  versionNumber: number;
  datasetName: string;
  purpose: DatasetUse;
  projectId: string;
  experimentId: string;
  ownerTenantId: string;
  ownerWorkspaceId: string;
};
export type DatasetCommand =
  | { type: 'create'; scope: WorkspaceScope; id: string; draft: DatasetDraft }
  | {
      type: 'link';
      scope: ResearchScope;
      experimentId: string;
      datasetId: string;
      versionId: string;
      purpose: DatasetUse;
    }
  | ({ scope: DatasetScope } & (
      | {
          type: 'draft';
          id: string;
          operation: DatasetContribution['operation'];
          targetId: string;
          example: DatasetExample;
        }
      | { type: 'import'; examples: { id: string; example: DatasetExample }[] }
      | { type: 'edit'; id: string; example: DatasetExample }
      | { type: 'submit' | 'validate' | 'withdraw'; id: string }
      | { type: 'assign'; id: string; reviewerId: string }
      | {
          type: 'review';
          id: string;
          decision: 'Approved' | 'Changes requested' | 'Rejected' | 'Quarantined';
          note: string;
        }
      | { type: 'publish'; versionId: string; summary: string }
      | { type: 'withdraw-version'; versionId: string; reason: string }
      | { type: 'grant-reviewer'; identityId: string }
      | { type: 'settings'; open: boolean; archived: boolean }
    ));
