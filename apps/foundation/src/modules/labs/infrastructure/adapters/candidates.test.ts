import { describe, expect, test } from 'vitest';
import {
  releaseChecks,
  type CandidateCommand,
  type ResearchProject,
  type ReleaseSource,
} from '@neumae/contracts';
import {
  candidateRole,
  evaluationPass,
  isCandidateVersion,
  toReleaseSource,
  type CandidateEnvironment,
} from '../../domain/release-candidates';
import { mockCandidateRepository as repo } from './mock-candidate-repository';
import { mockProposalRepository } from './mock-proposal-repository';
import { initialResearch } from './research-fixtures';
import type { CandidateSnapshot } from '../../application/ports/candidate-repository';
const snapshot = repo.initial();
const source = snapshot.records[0].sources[0];
function env(
  id: string,
  sources: ReleaseSource[] = [source],
  tenant = 'personal-' + id,
): CandidateEnvironment {
  return {
    sources,
    actor: {
      identityId: id,
      name: id,
      profile: null,
      canCreate: false,
      active: { identityId: id, tenantId: tenant, workspaceId: id + '-personal' },
      owner: { tenantId: tenant, workspaceId: id + '-personal', label: id, kind: 'personal' },
    },
  };
}
function apply(s: CandidateSnapshot, e: CandidateEnvironment, c: CandidateCommand) {
  const result = repo.execute(s, e, c);
  if (!result.ok) throw Error(result.error);
  return result.snapshot;
}
const scope = (e: CandidateEnvironment) => e.actor.active!;
const create = (e: CandidateEnvironment, sourceIds = [source.proposalId]): CandidateCommand => ({
  type: 'create',
  scope: scope(e),
  id: 'RC-TEST',
  version: '0.3-rc.1',
  sourceIds,
  integrationPlan: 'Synthetic paired evaluation integration.',
  rollbackPlan: 'Keep the fictional baseline reference.',
});
describe('release candidate preview', () => {
  test('only positive independent public community evidence enters model integration', () => {
    const project = initialResearch().find((p) => p.id === 'efficient-inference')!;
    const p = mockProposalRepository.initial().records.find((p) => p.id === 'NIP-0004')!;
    expect(toReleaseSource(p, project, true)).toEqual(source);
    expect(toReleaseSource(p, project, false)).toBeNull();
    expect(
      toReleaseSource({ ...p, draft: { ...p.draft, visibility: 'confidential' } }, project, true),
    ).toBeNull();
    expect(toReleaseSource({ ...p, revision: 2 }, project, true)).toBeNull();
    const negative: ResearchProject = {
      ...project,
      experiments: project.experiments.map((e) =>
        e.id === source.experimentId ? { ...e, stage: 'Negative results' } : e,
      ),
    };
    expect(toReleaseSource(p, negative, true)).toBeNull();
    expect(toReleaseSource(p, { ...project, visibility: 'private' }, true)).toBeNull();
    expect(
      toReleaseSource(p, { ...project, owner: { ...project.owner, kind: 'institution' } }, true),
    ).toBeNull();
  });
  test('explicit role and scoped grants do not follow arbitrary tenant ownership or contributor status', () => {
    expect(candidateRole(env('casey').actor)).toBe('integration');
    expect(candidateRole(env('riley').actor)).toBe('evaluation');
    expect(candidateRole(env('morgan').actor)).toBe('release-review');
    expect(repo.visible(snapshot, env('jordan'))).toHaveLength(0);
    expect(repo.visible(snapshot, env('casey', [source], 'other'))).toHaveLength(0);
    expect(repo.execute(snapshot, env('riley'), create(env('casey'))).ok).toBe(false);
    expect(repo.execute(snapshot, env('riley'), create(env('riley'))).ok).toBe(false);
  });
  test('candidate version uniqueness, baseline compatibility and pinned evidence freshness', () => {
    const casey = env('casey');
    expect(isCandidateVersion('0.1-rc.1', '0.1')).toBe(false);
    expect(isCandidateVersion('0.3-rc.1', '0.1')).toBe(true);
    expect(
      repo.execute(snapshot, casey, { ...create(casey), version: '0.2-rc.1' } as CandidateCommand)
        .ok,
    ).toBe(false);
    const incompatible = {
      ...source,
      proposalId: 'NIP-test',
      baseline: { ...source.baseline, id: 'code-reference' },
    };
    expect(
      repo.execute(
        snapshot,
        env('casey', [source, incompatible]),
        create(casey, [source.proposalId, incompatible.proposalId]),
      ).ok,
    ).toBe(false);
    expect(
      repo.execute(snapshot, casey, create(casey, [source.proposalId, source.proposalId])).ok,
    ).toBe(false);
    const draft = apply(snapshot, casey, create(casey));
    const submit: CandidateCommand = {
      type: 'submit',
      scope: scope(casey),
      id: 'RC-TEST',
      note: 'Fictional integration handoff.',
    };
    expect(repo.execute(draft, env('casey', [{ ...source, revision: 2 }]), submit).ok).toBe(false);
    expect(apply(draft, casey, submit).records.find((r) => r.id === 'RC-TEST')?.stage).toBe(
      'Independent evaluation',
    );
  });
  test('combines compatible recommendations with independent attribution and rejects changed dataset pins', () => {
    const second = snapshot.records[1].sources[1];
    const casey = env('casey', [source, second]);
    const created = apply(snapshot, casey, create(casey, [source.proposalId, second.proposalId]));
    expect(
      created.records.find((r) => r.id === 'RC-TEST')?.sources.map((s) => s.proposalId),
    ).toEqual([source.proposalId, second.proposalId]);
    expect(second.contributorIds).toContain('jordan');
    const changed = env('casey', [
      source,
      {
        ...second,
        datasetVersion: { datasetId: 'sample', versionId: 'changed', label: 'Example v2' },
      },
    ]);
    expect(
      repo.execute(created, changed, {
        type: 'submit',
        scope: scope(changed),
        id: 'RC-TEST',
        note: 'Fictional handoff.',
      }).ok,
    ).toBe(false);
  });
  test('regression or incomplete checklist blocks separate release decision; no action publishes', () => {
    const riley = env('riley'),
      morgan = env('morgan', []),
      casey = env('casey');
    const review: CandidateCommand = {
      type: 'evaluate',
      scope: scope(riley),
      id: 'RC-0001',
      scenario: 'regression',
      checks: [...releaseChecks],
      note: 'Regression found in invented scores.',
    };
    expect(repo.execute(snapshot, riley, { ...review, checks: [] }).ok).toBe(false);
    expect(repo.execute(snapshot, casey, { ...review, scope: scope(casey) }).ok).toBe(false);
    const blocked = apply(snapshot, riley, review);
    const blockedRecord = blocked.records.find((r) => r.id === 'RC-0001')!;
    expect(blockedRecord.stage).toBe('Changes required');
    expect(evaluationPass(blockedRecord.evaluation)).toBe(false);
    const decision: CandidateCommand = {
      type: 'decide',
      scope: scope(morgan),
      id: 'RC-0001',
      outcome: 'authorize-preview',
      note: 'Fictional release exercise.',
    };
    expect(repo.execute(blocked, morgan, decision).ok).toBe(false);
    const evaluated = apply(snapshot, riley, { ...review, scenario: 'within-limits' });
    expect(repo.execute(evaluated, riley, { ...decision, scope: scope(riley) }).ok).toBe(false);
    const authorized = apply(evaluated, morgan, decision).records.find((r) => r.id === 'RC-0001')!;
    expect(authorized.stage).toBe('Authorization simulated');
    expect(authorized.synthetic).toBe(true);
    expect(
      apply(evaluated, morgan, { ...decision, outcome: 'hold' }).records.find(
        (r) => r.id === 'RC-0001',
      )?.stage,
    ).toBe('Held');
  });
});
