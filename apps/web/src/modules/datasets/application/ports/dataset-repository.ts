import type {
  Dataset,
  DatasetCommand,
  DatasetContribution,
  DatasetReference,
  DatasetRole,
  DatasetScope,
  DatasetSummary,
  DatasetVersionSummary,
  DatasetRecord,
  DatasetUse,
  DatasetGrant,
  DatasetDraft,
} from '@neumae/contracts';
import type { DatasetActor, DatasetProjectPort, DatasetCandidate } from '../../domain/dataset';
export type DatasetSnapshot = { datasets: Dataset[]; links: DatasetReference[] };
export type DatasetDetail = {
  summary: DatasetSummary;
  role: DatasetRole | null;
  scope: DatasetScope | null;
  ownerLabel: string;
  versions: DatasetVersionSummary[];
  records: DatasetRecord[];
  contributions: DatasetContribution[];
  reviewers: DatasetGrant[];
  draft: DatasetDraft | null;
  canContribute: boolean;
  canManage: boolean;
  allowedUses: DatasetUse[];
  usage: {
    projectId: string;
    projectName: string;
    experimentId: string;
    versionId: string;
    versionNumber: number;
    purpose: DatasetUse;
    usable: boolean;
    contributionIds: string[];
  }[];
};
export type DatasetLinkOption = {
  datasetId: string;
  versionId: string;
  label: string;
  purpose: DatasetUse;
};
export type LinkStatus = { reference: DatasetReference; usable: boolean };
export type DatasetResult =
  | { ok: true; snapshot: DatasetSnapshot; message: string; datasetId?: string }
  | { ok: false; error: string };
export interface DatasetRepository {
  initial(): DatasetSnapshot;
  directory(s: DatasetSnapshot, a: DatasetActor, p: DatasetProjectPort): DatasetSummary[];
  mine(s: DatasetSnapshot, a: DatasetActor, p: DatasetProjectPort): DatasetSummary[];
  detail(
    s: DatasetSnapshot,
    a: DatasetActor,
    p: DatasetProjectPort,
    id: string,
    versionId?: string,
  ): DatasetDetail | null;
  contributions(s: DatasetSnapshot, a: DatasetActor, p: DatasetProjectPort): DatasetContribution[];
  reviews(s: DatasetSnapshot, a: DatasetActor, p: DatasetProjectPort): DatasetContribution[];
  candidates(
    s: DatasetSnapshot,
    a: DatasetActor,
    p: DatasetProjectPort,
    id: string,
  ): DatasetCandidate[];
  options(
    s: DatasetSnapshot,
    a: DatasetActor,
    p: DatasetProjectPort,
    projectId: string,
    experimentId: string,
  ): DatasetLinkOption[];
  links(
    s: DatasetSnapshot,
    a: DatasetActor,
    p: DatasetProjectPort,
    projectId: string,
    experimentId: string,
  ): LinkStatus[];
  execute(
    s: DatasetSnapshot,
    a: DatasetActor,
    p: DatasetProjectPort,
    c: DatasetCommand,
  ): DatasetResult;
}
