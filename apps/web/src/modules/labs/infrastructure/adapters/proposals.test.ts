import { describe, expect, test } from 'vitest';
import {
  scientificChecks,
  type ContributorProfile,
  type ProposalCommand,
  type ProposalDraft,
} from '@neumae/contracts';
import { mockProposalRepository as repo } from './mock-proposal-repository';
import { initialResearch } from './research-fixtures';
import { roleFor, type ResearchActor } from '../../domain/research';
import { accessFor, nextProposalStages, type ProposalEnvironment } from '../../domain/proposals';
import type { ProposalSnapshot } from '../../application/ports/proposal-repository';

function environment(id: string, eligible = false, tenant = 'personal-' + id): ProposalEnvironment {
  const profile: ContributorProfile | null = ['casey', 'riley', 'jordan'].includes(id)
    ? {
        identityId: id,
        displayName: id,
        primary: id === 'jordan' ? 'data-contributor' : 'researcher',
        disciplines: [id === 'jordan' ? 'data-contributor' : 'researcher'],
        biography: '',
        expertise: '',
        level: 1,
        founding: false,
        maintainer: false,
        publicProfile: false,
      }
    : null;
  const actor: ResearchActor = {
    identityId: id,
    name: id,
    profile,
    active: { identityId: id, tenantId: tenant, workspaceId: id + '-personal' },
    owner: { tenantId: tenant, workspaceId: id + '-personal', label: id, kind: 'personal' },
    canCreate: true,
  };
  return {
    actor,
    projects: initialResearch().flatMap((project) => {
      const role = roleFor(actor, project);
      return role ? [{ project, role }] : [];
    }),
    canCreateStandalone: true,
    previewReviewers: [
      { id: 'casey', name: 'Casey Chen' },
      { id: 'riley', name: 'Riley Park' },
    ],
    evidence: () => [
      {
        reference: { kind: 'concept' },
        label: 'Concept',
        description: 'Fictional',
        eligible: false,
        contributors: [],
      },
      {
        reference: { kind: 'experiment', experimentId: 'baseline-comparison' },
        label: 'Baseline',
        description: 'Fictional',
        eligible,
        contributors: ['casey'],
      },
      {
        reference: { kind: 'dataset', datasetId: 'math-reasoning', versionId: 'math-reasoning-v1' },
        label: 'Math',
        description: 'Fictional',
        eligible,
        contributors: ['jordan', 'casey'],
      },
    ],
  };
}
const scope = (env: ProposalEnvironment) => env.actor.active!;
function apply(s: ProposalSnapshot, e: ProposalEnvironment, c: ProposalCommand) {
  const r = repo.execute(s, e, c);
  if (!r.ok) throw Error(r.error);
  return r.snapshot;
}
const fixture = () => repo.initial().records[0].draft;
describe('improvement proposal preview', () => {
  test('confidential, standalone draft and wrong-context access restrictions', () => {
    const s = repo.initial(),
      casey = environment('casey'),
      jordan = environment('jordan'),
      riley = environment('riley'),
      alex = environment('alex');
    expect(repo.detail(s, jordan, 'NIP-0003')).toBeNull();
    expect(repo.detail(s, riley, 'NIP-0003')).not.toBeNull();
    expect(repo.detail(s, alex, 'NIP-0001')).toBeNull();
    expect(accessFor(casey, repo.detail(s, casey, 'NIP-0001')!).reviewer).toBe(false);
    const d = {
      ...fixture(),
      category: 'Standards' as const,
      evidence: { kind: 'concept' as const },
      reviewerId: 'riley',
    };
    const s2 = apply(s, alex, {
      type: 'create',
      scope: scope(alex),
      id: 'NIP-LOCAL-1',
      projectId: '',
      draft: d,
    });
    expect(repo.detail(s2, riley, 'NIP-LOCAL-1')).toBeNull();
    expect(repo.detail(s2, environment('alex', false, 'other'), 'NIP-LOCAL-1')).toBeNull();
    expect(
      repo.execute(s2, alex, {
        type: 'transition',
        scope: scope(casey),
        id: 'NIP-LOCAL-1',
        next: 'Technical triage',
        note: 'Preview triage',
        checks: [],
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(s2, alex, {
        type: 'create',
        scope: scope(alex),
        id: 'NIP-LOCAL-2',
        projectId: '',
        draft: { ...d, category: 'Security' },
      }).ok,
    ).toBe(false);
  });
  test('multi-actor lifecycle, revision and independent evidence gate', () => {
    const casey = environment('casey'),
      riley = environment('riley'),
      validated = environment('riley', true);
    const draft: ProposalDraft = { ...fixture(), evidence: { kind: 'concept' } };
    let s = apply(repo.initial(), casey, {
      type: 'create',
      scope: scope(casey),
      id: 'NIP-LOCAL-1',
      projectId: 'efficient-inference',
      draft,
    });
    const step = (
      env: ProposalEnvironment,
      next: ProposalRecordStage,
      checks: (typeof scientificChecks)[number][] = [],
    ) => {
      s = apply(s, env, {
        type: 'transition',
        scope: scope(env),
        id: 'NIP-LOCAL-1',
        next,
        note: 'Fictional transition rationale.',
        checks,
      });
    };
    step(casey, 'Technical triage');
    expect(
      repo.execute(s, casey, {
        type: 'transition',
        scope: scope(casey),
        id: 'NIP-LOCAL-1',
        next: 'Community discussion',
        note: 'Cannot approve own work',
        checks: [],
      }).ok,
    ).toBe(false);
    step(riley, 'Community discussion');
    s = apply(s, casey, {
      type: 'comment',
      scope: scope(casey),
      id: 'NIP-LOCAL-1',
      body: 'Fictional discussion.',
    });
    step(riley, 'Accepted for exploration');
    step(casey, 'Implementation or experimentation');
    s = apply(s, casey, {
      type: 'link-evidence',
      scope: scope(casey),
      id: 'NIP-LOCAL-1',
      evidence: { kind: 'experiment', experimentId: 'baseline-comparison' },
    });
    step(casey, 'Independent validation');
    expect(nextProposalStages(riley, repo.detail(s, riley, 'NIP-LOCAL-1')!)).not.toContain(
      'Technical recommendation',
    );
    expect(
      repo.execute(s, validated, {
        type: 'transition',
        scope: scope(validated),
        id: 'NIP-LOCAL-1',
        next: 'Technical recommendation',
        note: 'Insufficient checks',
        checks: [],
      }).ok,
    ).toBe(false);
    step(validated, 'Technical recommendation', [...scientificChecks]);
    const p = repo.detail(s, casey, 'NIP-LOCAL-1')!;
    expect(p.revision).toBe(2);
    expect(p.revisions[0].draft.evidence.kind).toBe('concept');
    expect(p.reviews[0].checks).toEqual(scientificChecks);
    expect(nextProposalStages(validated, p)).toEqual([]);
  });
  test('recusal excludes conflicted reviewer and history is preserved on revision', () => {
    const riley = environment('riley'),
      casey = environment('casey');
    let s = apply(repo.initial(), riley, {
      type: 'recuse',
      scope: scope(riley),
      id: 'NIP-0003',
      note: 'Fictional conflict of interest.',
    });
    expect(repo.detail(s, riley, 'NIP-0003')).toBeNull();
    const p = repo.detail(s, casey, 'NIP-0003')!;
    expect(p.recused).toEqual(['riley']);
    expect(
      repo.execute(s, casey, {
        type: 'revise',
        scope: scope(casey),
        id: p.id,
        draft: { ...p.draft, reviewerId: 'riley' },
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(s, casey, {
        type: 'revise',
        scope: scope(casey),
        id: p.id,
        draft: { ...p.draft, category: 'Standards', visibility: 'community' },
      }).ok,
    ).toBe(false);
    s = apply(s, casey, {
      type: 'revise',
      scope: scope(casey),
      id: p.id,
      draft: { ...p.draft, title: 'Revised confidential review' },
    });
    expect(repo.detail(s, casey, p.id)?.revision).toBe(2);
  });
  test('withdrawn dataset evidence and self review cannot authorize recommendation', () => {
    const riley = environment('riley'),
      p = repo.initial().records.find((p) => p.id === 'NIP-0002')!;
    const record = { ...p, stage: 'Independent validation' as const };
    expect(nextProposalStages(riley, record)).not.toContain('Technical recommendation');
    expect(nextProposalStages(environment('riley', true), record)).toContain(
      'Technical recommendation',
    );
    expect(
      accessFor(environment('casey', true), {
        ...record,
        draft: { ...record.draft, reviewerId: 'casey' },
      }).reviewer,
    ).toBe(false);
  });
});
type ProposalRecordStage = import('@neumae/contracts').ProposalStage;
