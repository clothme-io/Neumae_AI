import {
  releaseChecks,
  type CandidateEvaluation,
  type ProposalRecord,
  type ResearchProject,
  type ReleaseCandidate,
  type ReleaseSource,
  type RegressionMetric,
  type RegressionScenario,
  type WorkspaceScope,
} from '@neumae/contracts';
import { checksComplete } from './proposals';
import { sameWorkspace, type ResearchActor } from './research';

export const candidatePath = '/labs/releases';
export type CandidateRole = 'integration' | 'evaluation' | 'release-review';
export type CandidateEnvironment = { actor: ResearchActor; sources: ReleaseSource[] };
export const roleLabel: Record<CandidateRole, string> = {
  integration: 'Labs integration',
  evaluation: 'Independent evaluation',
  'release-review': 'Release decision preview',
};

/** Explicit synthetic grants; neither an owner nor a contributor automatically gets a release role. */
export function candidateRole(actor: ResearchActor): CandidateRole | null {
  const id = actor.identityId;
  if (
    !id ||
    actor.active?.identityId !== id ||
    actor.owner?.kind !== 'personal' ||
    actor.active.tenantId !== 'personal-' + id ||
    actor.active.workspaceId !== id + '-personal'
  )
    return null;
  return id === 'casey'
    ? 'integration'
    : id === 'riley'
      ? 'evaluation'
      : id === 'morgan'
        ? 'release-review'
        : null;
}
export function candidateScope(env: CandidateEnvironment, scope: WorkspaceScope) {
  return !!candidateRole(env.actor) && sameWorkspace(env.actor.active, scope);
}

/** Release intake only collects shareable, positively validated model-change evidence. */
export function toReleaseSource(
  p: ProposalRecord,
  project: ResearchProject,
  eligible: boolean,
): ReleaseSource | null {
  if (
    !eligible ||
    p.stage !== 'Technical recommendation' ||
    p.draft.visibility !== 'community' ||
    !['Research', 'Implementation'].includes(p.draft.category) ||
    p.projectId !== project.id ||
    p.owner.tenantId !== project.owner.tenantId ||
    p.owner.workspaceId !== project.owner.workspaceId ||
    project.owner.kind !== 'community' ||
    project.visibility !== 'public' ||
    project.status !== 'active' ||
    p.draft.evidence.kind !== 'experiment'
  )
    return null;
  const evidenceId = p.draft.evidence.experimentId;
  const e = project.experiments.find((e) => e.id === evidenceId);
  const review = p.reviews.find(
    (r) =>
      r.revision === p.revision &&
      r.outcome === 'Technical recommendation' &&
      checksComplete(r.checks),
  );
  if (
    !e ||
    e.stage !== 'Validated' ||
    !e.results ||
    !review ||
    review.reviewerId !== p.draft.reviewerId ||
    review.reviewerId === p.authorId ||
    p.recused.includes(review.reviewerId) ||
    e.contributors.includes(review.reviewerId) ||
    !project.members.some((m) => m.identityId === review.reviewerId && m.role === 'reviewer')
  )
    return null;
  return {
    proposalId: p.id,
    revision: p.revision,
    title: p.draft.title,
    projectId: project.id,
    experimentId: e.id,
    authorId: p.authorId,
    authorName: p.authorName,
    contributorIds: [...new Set([p.authorId, ...e.contributors])],
    scientificReviewerId: review.reviewerId,
    baseline: { ...e.baseline },
  };
}
export function sameBaseline(a: ReleaseSource['baseline'], b: ReleaseSource['baseline']) {
  return a.id === b.id && a.version === b.version;
}
export function canCompareSources(sources: ReleaseSource[]) {
  return sources.length > 0 && sources.every((s) => sameBaseline(s.baseline, sources[0].baseline));
}
export function isCandidateVersion(version: string, baseline: string) {
  if (!/^\d+\.\d+(\.\d+)?-rc\.[1-9]\d*$/.test(version)) return false;
  const target = version.split('-')[0].split('.').map(Number);
  const base = baseline.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const difference = (target[i] ?? 0) - (base[i] ?? 0);
    if (difference) return difference > 0;
  }
  return false;
}
export function sourceCurrent(candidate: ReleaseCandidate, available: ReleaseSource[]) {
  return candidate.sources.every((s) =>
    available.some(
      (a) =>
        a.proposalId === s.proposalId &&
        a.revision === s.revision &&
        a.experimentId === s.experimentId &&
        a.projectId === s.projectId &&
        sameBaseline(a.baseline, s.baseline) &&
        a.scientificReviewerId === s.scientificReviewerId &&
        a.datasetVersion?.datasetId === s.datasetVersion?.datasetId &&
        a.datasetVersion?.versionId === s.datasetVersion?.versionId,
    ),
  );
}
export function comparisonFor(scenario: RegressionScenario): RegressionMetric[] {
  return [
    {
      name: 'Task accuracy',
      unit: '%',
      baseline: 82,
      candidate: scenario === 'regression' ? 77 : 84,
      direction: 'higher',
      allowedRegression: 1,
    },
    {
      name: 'Median latency',
      unit: 'ms',
      baseline: 140,
      candidate: 132,
      direction: 'lower',
      allowedRegression: 5,
    },
    {
      name: 'Compatibility cases',
      unit: '%',
      baseline: 100,
      candidate: 100,
      direction: 'higher',
      allowedRegression: 0,
    },
  ];
}
export function metricPass(m: RegressionMetric) {
  const loss = m.direction === 'higher' ? m.baseline - m.candidate : m.candidate - m.baseline;
  return loss <= m.allowedRegression;
}
export function completeReleaseChecks(checks: readonly string[]) {
  return checks.length === releaseChecks.length && releaseChecks.every((c) => checks.includes(c));
}
export function evaluationPass(e: CandidateEvaluation | null) {
  return (
    !!e && e.metrics.length > 0 && e.metrics.every(metricPass) && completeReleaseChecks(e.checks)
  );
}
export function candidateActions(env: CandidateEnvironment, c: ReleaseCandidate) {
  const role = candidateRole(env.actor),
    id = env.actor.identityId;
  const independent =
    !!id && c.integrationOwnerId !== id && c.sources.every((s) => !s.contributorIds.includes(id));
  return {
    submit:
      role === 'integration' &&
      c.integrationOwnerId === id &&
      c.stage === 'Draft' &&
      sourceCurrent(c, env.sources),
    evaluate:
      role === 'evaluation' &&
      independent &&
      c.stage === 'Independent evaluation' &&
      sourceCurrent(c, env.sources),
    decide:
      role === 'release-review' &&
      independent &&
      c.stage === 'Awaiting release review' &&
      c.evaluation?.reviewerId !== id &&
      c.sources.every((s) => s.scientificReviewerId !== id) &&
      evaluationPass(c.evaluation),
  };
}
