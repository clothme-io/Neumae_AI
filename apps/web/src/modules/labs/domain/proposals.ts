import {
  proposalCategories,
  scientificChecks,
  type ProposalDraft,
  type ProposalEvidence,
  type ProposalRecord,
  type ProposalStage,
  type ResearchProject,
  type ResearchRole,
} from '@neumae/contracts';
import { validText } from './contributors';
import { canWrite, roleFor, sameWorkspace, type ResearchActor } from './research';

export type ProposalEvidenceView = {
  reference: ProposalEvidence;
  label: string;
  description: string;
  eligible: boolean;
  contributors: string[];
  href?: string;
};
export type ProposalProject = { project: ResearchProject; role: ResearchRole };
export type ProposalEnvironment = {
  actor: ResearchActor;
  projects: ProposalProject[];
  evidence: (projectId: string) => ProposalEvidenceView[];
  previewReviewers: { id: string; name: string }[];
  canCreateStandalone: boolean;
};
export const proposalPath = '/labs/proposals';
export function evidenceKey(ref: ProposalEvidence) {
  return ref.kind === 'concept'
    ? 'concept'
    : ref.kind === 'experiment'
      ? 'experiment:' + ref.experimentId
      : 'dataset:' + ref.datasetId + ':' + ref.versionId;
}
export function evidenceFor(env: ProposalEnvironment, projectId: string, ref: ProposalEvidence) {
  return env.evidence(projectId).find((e) => evidenceKey(e.reference) === evidenceKey(ref));
}
export function projectFor(env: ProposalEnvironment, id: string) {
  const detail = env.projects.find((item) => item.project.id === id);
  return detail && roleFor(env.actor, detail.project) === detail.role ? detail : null;
}
export function canCreateProposal(env: ProposalEnvironment, projectId: string) {
  if (!env.actor.active || !env.actor.owner || !env.actor.identityId) return false;
  if (!projectId) return env.canCreateStandalone && env.actor.owner.kind === 'personal';
  const project = projectFor(env, projectId);
  return !!project && project.project.status === 'active' && canWrite(project.role);
}
export function eligibleReviewers(
  env: ProposalEnvironment,
  projectId: string,
  author: string,
  ref: ProposalEvidence,
  recused: string[] = [],
) {
  const project = projectFor(env, projectId);
  const contributors = evidenceFor(env, projectId, ref)?.contributors ?? [];
  const people = projectId
    ? (project?.project.members
        .filter((m) => m.role === 'reviewer')
        .map((m) => ({ id: m.identityId, name: m.name })) ?? [])
    : env.previewReviewers;
  return people.filter(
    (p) => p.id !== author && !recused.includes(p.id) && !contributors.includes(p.id),
  );
}
export function canReadProposal(env: ProposalEnvironment, record: ProposalRecord) {
  const { actor } = env;
  if (!actor.active || !actor.identityId || !actor.owner) return false;
  const project = record.projectId ? projectFor(env, record.projectId) : null;
  if (
    record.projectId &&
    (!project ||
      project.project.owner.tenantId !== record.owner.tenantId ||
      project.project.owner.workspaceId !== record.owner.workspaceId)
  )
    return false;
  if (!record.projectId && actor.owner.kind !== 'personal') return false;
  const author =
    actor.identityId === record.authorId &&
    (record.projectId ||
      (actor.active.tenantId === record.owner.tenantId &&
        actor.active.workspaceId === record.owner.workspaceId));
  if (author) return true;
  if (record.stage === 'Draft') return false;
  const reviewer =
    record.draft.reviewerId === actor.identityId &&
    eligibleReviewers(
      env,
      record.projectId,
      record.authorId,
      record.draft.evidence,
      record.recused,
    ).some((p) => p.id === actor.identityId);
  if (reviewer) return true;
  return record.draft.visibility === 'community' && record.stage !== 'Withdrawn';
}
export function accessFor(env: ProposalEnvironment, record: ProposalRecord) {
  const readable = canReadProposal(env, record);
  const active =
    !record.projectId || projectFor(env, record.projectId)?.project.status === 'active';
  const author =
    readable &&
    !!active &&
    env.actor.identityId === record.authorId &&
    canCreateProposal(env, record.projectId) &&
    (!!record.projectId ||
      (env.actor.active?.tenantId === record.owner.tenantId &&
        env.actor.active.workspaceId === record.owner.workspaceId));
  const reviewer =
    readable &&
    !!active &&
    env.actor.identityId === record.draft.reviewerId &&
    eligibleReviewers(
      env,
      record.projectId,
      record.authorId,
      record.draft.evidence,
      record.recused,
    ).some((p) => p.id === env.actor.identityId);
  const evidence = evidenceFor(env, record.projectId, record.draft.evidence);
  return {
    readable,
    author,
    reviewer,
    evidence,
    canComment: readable && !!active && record.stage === 'Community discussion',
  };
}
export function validateProposal(
  env: ProposalEnvironment,
  projectId: string,
  author: string,
  draft: ProposalDraft,
  recused: string[] = [],
) {
  if (!canCreateProposal(env, projectId))
    return 'Choose an accessible active project or a personal workspace.';
  if (
    !proposalCategories.includes(draft.category) ||
    !['community', 'confidential'].includes(draft.visibility)
  )
    return 'Choose a valid proposal category and review visibility.';
  const project = projectFor(env, projectId)?.project;
  if (
    (draft.category === 'Security' || project?.visibility === 'private') &&
    draft.visibility !== 'confidential'
  )
    return 'Security and private project proposals require confidential review.';
  if (!validText(draft.title, 5, 120)) return 'Enter a title between 5 and 120 characters.';
  for (const field of [
    'problem',
    'solution',
    'rationale',
    'benefits',
    'alternatives',
    'compatibility',
    'safety',
    'resources',
    'methodology',
    'rights',
    'limitations',
  ] as const)
    if (!validText(draft[field], 3, 1500))
      return 'Complete each submission section (3–1500 characters). Use “Not applicable” with a reason when appropriate.';
  if (draft.evidence.kind !== 'concept' && !evidenceFor(env, projectId, draft.evidence))
    return 'Select evidence available in your active context.';
  if (
    draft.reviewerId &&
    !eligibleReviewers(env, projectId, author, draft.evidence, recused).some(
      (r) => r.id === draft.reviewerId,
    )
  )
    return 'Select an independent, eligible reviewer.';
  return null;
}
export function evidenceReady(record: ProposalRecord, evidence?: ProposalEvidenceView) {
  if (
    ['Research', 'Implementation'].includes(record.draft.category) &&
    record.draft.evidence.kind !== 'experiment'
  )
    return false;
  if (record.draft.evidence.kind === 'concept')
    return !['Research', 'Implementation'].includes(record.draft.category);
  return !!evidence?.eligible;
}
export function nextProposalStages(
  env: ProposalEnvironment,
  record: ProposalRecord,
): ProposalStage[] {
  const { author, reviewer, evidence } = accessFor(env, record);
  switch (record.stage) {
    case 'Draft':
      return author ? ['Technical triage', 'Withdrawn'] : [];
    case 'Technical triage':
      return reviewer
        ? ['Community discussion', 'Changes requested', 'Deferred', 'Rejected']
        : author
          ? ['Withdrawn']
          : [];
    case 'Community discussion':
      return reviewer
        ? ['Accepted for exploration', 'Changes requested', 'Deferred', 'Rejected']
        : author
          ? ['Withdrawn']
          : [];
    case 'Accepted for exploration':
      return author ? ['Implementation or experimentation', 'Withdrawn'] : [];
    case 'Implementation or experimentation':
      return author ? ['Independent validation', 'Withdrawn'] : [];
    case 'Independent validation':
      return reviewer
        ? [
            ...(evidenceReady(record, evidence) ? ['Technical recommendation' as const] : []),
            'Changes requested',
            'Deferred',
            'Rejected',
          ]
        : author
          ? ['Withdrawn']
          : [];
    case 'Changes requested':
    case 'Deferred':
      return author ? ['Withdrawn'] : [];
    default:
      return [];
  }
}
export function scopeMatches(
  env: ProposalEnvironment,
  scope: NonNullable<ResearchActor['active']>,
) {
  return sameWorkspace(env.actor.active, scope) && env.actor.identityId === scope.identityId;
}
export function checksComplete(checks: readonly string[]) {
  return (
    checks.length === scientificChecks.length && scientificChecks.every((c) => checks.includes(c))
  );
}

export function proposalStageLabel(record: ProposalRecord) {
  return record.stage === 'Community discussion' && record.draft.visibility === 'confidential'
    ? 'Confidential discussion'
    : record.stage;
}
