import {
  releaseChecks,
  type CandidateCommand,
  type ReleaseCandidate,
  type CandidateStage,
} from '@neumae/contracts';
import type {
  CandidateRepository,
  CandidateResult,
  CandidateSnapshot,
} from '../../application/ports/candidate-repository';
import {
  candidateActions,
  candidateRole,
  candidateScope,
  canCompareSources,
  comparisonFor,
  completeReleaseChecks,
  evaluationPass,
  isCandidateVersion,
  toReleaseSource,
  type CandidateEnvironment,
} from '../../domain/release-candidates';
import { validText } from '../../domain/contributors';
import { initialResearch } from './research-fixtures';
import { mockProposalRepository } from './mock-proposal-repository';

function initial(): CandidateSnapshot {
  const proposals = mockProposalRepository.initial().records;
  const project = initialResearch().find((p) => p.id === 'efficient-inference');
  const sources = proposals
    .filter((p) => ['NIP-0004', 'NIP-0005'].includes(p.id))
    .flatMap((p) => {
      const source = project && toReleaseSource(p, project, true);
      return source ? [source] : [];
    });
  if (sources.length !== 2) throw Error('Release preview fixtures missing.');
  const source = sources[0];
  const base: ReleaseCandidate = {
    id: 'RC-0001',
    baseline: source.baseline,
    version: '0.2-rc.1',
    sources: [source],
    integrationOwnerId: 'casey',
    integrationPlan:
      'Integrate the fictional paired coverage protocol against the pinned text baseline; compare the combined evaluation with the prior example.',
    rollbackPlan:
      'Retain the baseline documentation reference v0.1 and revert the example integration if checks fail. No checkpoint exists.',
    stage: 'Independent evaluation',
    evaluation: null,
    decision: null,
    history: [
      { stage: 'Draft', actorId: 'casey', note: 'Selected the recommended synthetic improvement.' },
      {
        stage: 'Independent evaluation',
        actorId: 'casey',
        note: 'Submitted a fictional integrated candidate for review.',
      },
    ],
    synthetic: true,
  };
  return {
    records: structuredClone([
      base,
      {
        ...base,
        id: 'RC-0002',
        sources,
        integrationPlan:
          'Combine the paired coverage and response format consistency changes in one illustrative candidate; evaluate their interactions against the common baseline.',
        version: '0.2-rc.2',
        stage: 'Awaiting release review',
        evaluation: {
          reviewerId: 'riley',
          metrics: comparisonFor('within-limits'),
          checks: [...releaseChecks],
          note: 'Seeded synthetic integrated evaluation; all example gates met.',
        },
        history: [
          ...base.history,
          {
            stage: 'Awaiting release review',
            actorId: 'riley',
            note: 'Fictional integrated evaluation completed.',
          },
        ],
      },
    ]),
  };
}
const fail = (error: string): CandidateResult => ({ ok: false, error });
const save = (s: CandidateSnapshot, c: ReleaseCandidate, message: string): CandidateResult => ({
  ok: true,
  snapshot: { records: [...s.records.filter((r) => r.id !== c.id), c] },
  id: c.id,
  message,
});
function visible(s: CandidateSnapshot, env: CandidateEnvironment) {
  return candidateRole(env.actor) ? s.records : [];
}
function execute(
  s: CandidateSnapshot,
  env: CandidateEnvironment,
  cmd: CandidateCommand,
): CandidateResult {
  const id = env.actor.identityId,
    role = candidateRole(env.actor);
  if (!id || !candidateScope(env, cmd.scope))
    return fail('Release access is unavailable in your active workspace.');
  if (cmd.type === 'create') {
    if (role !== 'integration')
      return fail('Only the integration preview role can prepare a candidate.');
    const sources = env.sources.filter((source) => cmd.sourceIds.includes(source.proposalId));
    if (sources.length !== cmd.sourceIds.length || !canCompareSources(sources))
      return fail('Select eligible, recommended improvements with the same pinned baseline.');
    const baseline = sources[0].baseline;
    if (!isCandidateVersion(cmd.version, baseline.version))
      return fail('Use a release candidate version newer than the baseline, such as 0.3-rc.1.');
    if (
      !validText(cmd.id, 4, 80) ||
      s.records.some(
        (r) => r.id === cmd.id || (r.baseline.id === baseline.id && r.version === cmd.version),
      )
    )
      return fail('That candidate identifier or model version already exists.');
    if (!validText(cmd.integrationPlan, 5, 1500) || !validText(cmd.rollbackPlan, 5, 1500))
      return fail('Provide integration and rollback plans.');
    const record: ReleaseCandidate = {
      id: cmd.id,
      baseline: { ...baseline },
      version: cmd.version,
      sources: structuredClone(sources),
      integrationOwnerId: id,
      integrationPlan: cmd.integrationPlan.trim(),
      rollbackPlan: cmd.rollbackPlan.trim(),
      stage: 'Draft',
      evaluation: null,
      decision: null,
      history: [{ stage: 'Draft', actorId: id, note: 'Prepared a synthetic integration dossier.' }],
      synthetic: true,
    };
    return save(s, record, 'Release candidate draft created.');
  }
  const existing = visible(s, env).find((r) => r.id === cmd.id);
  if (!existing) return fail('Release candidate unavailable.');
  const c = structuredClone(existing);
  const actions = candidateActions(env, c);
  if (!validText(cmd.note, 3, 1500)) return fail('Provide a review or transition rationale.');
  const note = cmd.note.trim();
  function transition(stage: CandidateStage, message: string) {
    c.stage = stage;
    c.history.push({ stage, actorId: id!, note });
    return save(s, c, message);
  }
  if (cmd.type === 'submit') {
    if (!actions.submit)
      return fail(
        'Integration submission requires the current pinned recommended evidence and the integration role.',
      );
    return transition(
      'Independent evaluation',
      'Submitted the fictional candidate for independent evaluation.',
    );
  }
  if (cmd.type === 'evaluate') {
    if (!actions.evaluate)
      return fail('Independent evaluation is unavailable for this role, stage or evidence.');
    if (cmd.scenario !== 'within-limits' && cmd.scenario !== 'regression')
      return fail('Choose an available synthetic comparison.');
    if (!completeReleaseChecks(cmd.checks))
      return fail('Complete all six integrated review checks before recording an outcome.');
    c.evaluation = {
      reviewerId: id,
      metrics: comparisonFor(cmd.scenario),
      checks: [...cmd.checks],
      note: cmd.note.trim(),
    };
    const passed = evaluationPass(c.evaluation);
    return transition(
      passed ? 'Awaiting release review' : 'Changes required',
      passed
        ? 'Synthetic evaluation recorded. Separate release review remains.'
        : 'Regression detected. Candidate held for changes; prepare a new version.',
    );
  }
  if (!actions.decide || !['authorize-preview', 'hold'].includes(cmd.outcome))
    return fail('A different release reviewer and a complete passing evaluation are required.');
  c.decision = { reviewerId: id, outcome: cmd.outcome, note: cmd.note.trim() };
  return transition(
    cmd.outcome === 'authorize-preview' ? 'Authorization simulated' : 'Held',
    cmd.outcome === 'authorize-preview'
      ? 'Authorization exercise recorded. Actual release remains locked.'
      : 'Release review held the fictional candidate.',
  );
}
export const mockCandidateRepository: CandidateRepository = { initial, visible, execute };
