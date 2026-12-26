import { describe, expect, test } from 'vitest';
import type {
  ResearchCommand,
  ResearchDraft,
  ExperimentDraft,
  ContributorProfile,
  ResearchOwner,
  ContributorDiscipline,
} from '@neumae/contracts';
import type { ResearchActor } from '../../domain/research';
import { workspaceEligibility } from '../../domain/experiment-workspace';
import type { ResearchSnapshot } from '../../application/ports/research-repository';
import { mockResearchRepository as repo } from './mock-research-repository';
const actor = (
  id: string,
  discipline: ContributorDiscipline = 'engineer',
  owner?: ResearchOwner,
): ResearchActor => {
  const o = owner ?? {
    tenantId: 'personal-' + id,
    workspaceId: id + '-personal',
    label: id + ' workspace',
    kind: 'personal',
  };
  const profile: ContributorProfile = {
    identityId: id,
    displayName: id,
    primary: discipline,
    disciplines: [discipline],
    biography: '',
    expertise: 'Example',
    founding: false,
    level: 1,
    maintainer: false,
    publicProfile: false,
  };
  return {
    identityId: id,
    name: id,
    profile,
    owner: o,
    canCreate: true,
    active: { identityId: id, tenantId: o.tenantId, workspaceId: o.workspaceId },
  };
};
const casey = actor('casey'),
  jordan = actor('jordan', 'data-contributor'),
  riley = actor('riley', 'researcher');
const atlas = actor('casey', 'engineer', {
  tenantId: 'institute',
  workspaceId: 'atlas-enterprise',
  label: 'Atlas',
  kind: 'institution',
});
const guest: ResearchActor = {
  identityId: null,
  name: 'Guest',
  profile: null,
  owner: null,
  canCreate: false,
  active: null,
};
const draft: ResearchDraft = {
  name: 'Fictional project',
  description: 'A safe example description.',
  objectives: 'Compare fictional outcomes.',
  hypothesis: 'A fictional hypothesis.',
  evaluation: 'Review the evidence.',
  category: 'Evaluation',
  visibility: 'public',
  baselineId: 'text-reference',
  disciplines: ['researcher', 'data-contributor'],
};
const experiment: ExperimentDraft = {
  title: 'Synthetic experiment',
  hypothesis: 'Compare fictional numbers',
  methodology: 'Fictional paired comparison',
  dataset: 'Example v0.1',
  metric: 'Accuracy (%)',
  criterion: 'At least baseline',
  reviewer: 'riley',
  contributors: ['casey', 'jordan'],
};
const apply = (s: ResearchSnapshot, a: ResearchActor, c: ResearchCommand) => {
  const out = repo.execute(s, a, c);
  if (!out.ok) throw Error(out.error);
  return out.snapshot;
};
const scope = (s: ResearchSnapshot, a: ResearchActor, id = 'efficient-inference') => {
  const result = repo.detail(s, a, id);
  if (!result) throw Error('Missing scoped project');
  return result.scope;
};
describe('research workspaces', () => {
  test('safe public discovery, community admission, and institutional access', () => {
    const s = repo.initial();
    expect(repo.directory(s, guest).map((p) => p.id)).toEqual([
      'efficient-inference',
      'code-quality',
      'alignment-evaluation',
    ]);
    expect(repo.directory(s, { ...casey, profile: null }).map((p) => p.id)).toEqual([
      'efficient-inference',
      'code-quality',
      'alignment-evaluation',
    ]);
    expect(repo.directory(s, jordan).some((p) => p.id === 'multilingual-intelligence')).toBe(true);
    expect(repo.directory(s, jordan).some((p) => p.id === 'atlas-private')).toBe(false);
    expect(repo.detail(s, guest, 'efficient-inference')).toBeNull();
    expect(repo.detail(s, casey, 'atlas-private')).toBeNull();
    expect(repo.detail(s, atlas, 'atlas-private')?.role).toBe('lead');
    expect(repo.detail(s, atlas, 'efficient-inference')).toBeNull();
    expect(Object.keys(repo.directory(s, guest)[0])).toEqual([
      'id',
      'name',
      'description',
      'category',
      'visibility',
      'baseline',
      'disciplines',
      'status',
    ]);
  });
  test('creation requires admission, workspace ownership, allowed visibility and pinned registry model', () => {
    const s = repo.initial(),
      c: ResearchCommand = { type: 'create', id: 'new-project', scope: casey.active!, draft };
    expect(repo.execute(s, { ...casey, profile: null }, c).ok).toBe(false);
    expect(repo.execute(s, { ...casey, canCreate: false }, c).ok).toBe(false);
    expect(repo.execute(s, atlas, { ...c, scope: atlas.active! }).ok).toBe(false);
    expect(
      repo.execute(s, casey, { ...c, draft: { ...draft, baselineId: 'non-existent' } }).ok,
    ).toBe(false);
    const n = apply(s, casey, c);
    expect(repo.detail(n, casey, 'new-project')?.project.baseline.version).toBe('0.1');
    expect(repo.detail(n, jordan, 'new-project')).toBeNull();
  });
  test('rejects stale identity, project, tenant and workspace scopes', () => {
    const s = repo.initial(),
      sc = scope(s, casey),
      c: ResearchCommand = {
        type: 'discussion',
        scope: sc,
        id: 'new-discussion',
        title: 'Discussion',
        body: 'Synthetic message.',
      };
    expect(repo.execute(s, atlas, c).ok).toBe(false);
    expect(repo.execute(s, jordan, c).ok).toBe(false);
    expect(repo.execute(s, casey, { ...c, scope: { ...sc, ownerTenantId: 'institute' } }).ok).toBe(
      false,
    );
    expect(
      repo.execute(s, casey, { ...c, scope: { ...sc, ownerWorkspaceId: 'atlas-enterprise' } }).ok,
    ).toBe(false);
    expect(repo.execute(s, casey, { ...c, scope: { ...sc, projectId: 'atlas-private' } }).ok).toBe(
      false,
    );
    expect(repo.detail(s, casey, 'efficient-inference')?.project.discussions).toHaveLength(1);
  });
  test('explicit requests and invitations grant only project roles', () => {
    let s = repo.initial();
    expect(repo.detail(s, jordan, 'code-quality')).toBeNull();
    expect(
      repo.execute(s, jordan, { type: 'join', projectId: 'code-quality', scope: jordan.active! })
        .ok,
    ).toBe(false);
    s = apply(s, casey, {
      type: 'decide-request',
      scope: scope(s, casey, 'code-quality'),
      identityId: 'jordan',
      role: 'data-contributor',
      accept: true,
    });
    expect(repo.detail(s, jordan, 'code-quality')?.role).toBe('data-contributor');
    expect(repo.detail(s, jordan, 'atlas-private')).toBeNull();
    s = apply(s, riley, {
      type: 'respond-invitation',
      projectId: 'code-quality',
      scope: riley.active!,
      accept: true,
    });
    expect(repo.detail(s, riley, 'code-quality')?.role).toBe('reviewer');
    expect(repo.canJoin(s, atlas, 'efficient-inference')).toBe(false);
    s = apply(s, jordan, {
      type: 'join',
      projectId: 'alignment-evaluation',
      scope: jordan.active!,
    });
    expect(repo.request(s, jordan, 'alignment-evaluation')?.kind).toBe('request');
    expect(repo.detail(s, jordan, 'alignment-evaluation')).toBeNull();
    s = apply(s, riley, {
      type: 'decide-request',
      scope: scope(s, riley, 'alignment-evaluation'),
      identityId: 'jordan',
      role: 'data-contributor',
      accept: true,
    });
    expect(repo.detail(s, jordan, 'alignment-evaluation')?.role).toBe('data-contributor');
  });
  test('data-only contributor can update assigned tasks, post discussion and revise notes', () => {
    let s = repo.initial();
    const sc = scope(s, jordan);
    s = apply(s, jordan, { type: 'task-status', scope: sc, id: 'task-fixture', status: 'Done' });
    s = apply(s, jordan, {
      type: 'reply',
      scope: sc,
      id: 'discussion-fixture',
      body: 'Fictional data review',
    });
    s = apply(s, jordan, {
      type: 'revise-document',
      scope: sc,
      id: 'doc-fixture',
      body: 'Revised synthetic notes.',
    });
    const p = repo.detail(s, jordan, 'efficient-inference')!.project;
    expect(p.tasks[0].status).toBe('Done');
    expect(p.documents[0].revisions).toHaveLength(3);
    expect(p.discussions[0].replies.at(-1)?.author).toBe('jordan');
    expect(
      repo.execute(s, jordan, {
        type: 'settings',
        scope: sc,
        visibility: 'public',
        status: 'archived',
        disciplines: ['researcher'],
      }).ok,
    ).toBe(false);
  });
  test('full experiment lifecycle requires author, assigned independent reviewer and finite results', () => {
    let s = repo.initial();
    const lead = scope(s, casey),
      review = scope(s, riley);
    s = apply(s, casey, { type: 'experiment', scope: lead, id: 'e2', draft: experiment });
    expect(
      repo.execute(s, casey, {
        type: 'advance',
        scope: lead,
        id: 'e2',
        next: 'Exploration authorized',
        note: 'Skip review',
      }).ok,
    ).toBe(false);
    for (const next of ['Methodology defined', 'Review requested'] as const)
      s = apply(s, casey, {
        type: 'advance',
        scope: lead,
        id: 'e2',
        next,
        note: 'Synthetic methodology ready.',
      });
    expect(
      repo.execute(s, casey, {
        type: 'advance',
        scope: lead,
        id: 'e2',
        next: 'Exploration authorized',
        note: 'Self review',
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(s, jordan, {
        type: 'advance',
        scope: scope(s, jordan),
        id: 'e2',
        next: 'Exploration authorized',
        note: 'Not assigned',
      }).ok,
    ).toBe(false);
    s = apply(s, riley, {
      type: 'advance',
      scope: review,
      id: 'e2',
      next: 'Exploration authorized',
      note: 'Reviewed fictional protocol.',
    });
    const results = {
      baselineValue: '82',
      candidateValue: '84',
      results: 'Fictional comparison.',
      limitations: 'No actual run.',
      reproduction: 'Compare fictional values.',
    };
    expect(
      repo.execute(s, casey, {
        type: 'results',
        scope: lead,
        id: 'e2',
        results: { ...results, candidateValue: 'Infinity' },
      }).ok,
    ).toBe(false);
    s = apply(s, casey, { type: 'results', scope: lead, id: 'e2', results });
    s = apply(s, casey, {
      type: 'advance',
      scope: lead,
      id: 'e2',
      next: 'Independent validation',
      note: 'Please review.',
    });
    s = apply(s, riley, {
      type: 'advance',
      scope: review,
      id: 'e2',
      next: 'Validated',
      note: 'Fictional evidence reviewed.',
    });
    expect(
      repo.detail(s, casey, 'efficient-inference')!.project.experiments.find((e) => e.id === 'e2')
        ?.stage,
    ).toBe('Validated');
  });
  test('independent negative outcome, archive lock and role-specific restrictions', () => {
    let s = repo.initial();
    const lead = scope(s, casey),
      review = scope(s, riley);
    expect(
      repo.execute(s, riley, {
        type: 'create-task',
        scope: review,
        task: {
          id: 'r',
          title: 'Task',
          description: 'Fictional',
          priority: 'Normal',
          assignee: 'jordan',
          experimentId: '',
        },
      }).ok,
    ).toBe(false);
    s = apply(s, riley, {
      type: 'advance',
      scope: review,
      id: 'baseline-comparison',
      next: 'Negative results',
      note: 'Fictional limitations prevent acceptance.',
    });
    expect(repo.detail(s, casey, 'efficient-inference')!.project.experiments[0].stage).toBe(
      'Negative results',
    );
    s = apply(s, casey, {
      type: 'settings',
      scope: lead,
      visibility: 'public',
      status: 'archived',
      disciplines: ['researcher'],
    });
    expect(
      repo.execute(s, casey, {
        type: 'discussion',
        scope: lead,
        id: 'x',
        title: 'New note',
        body: 'Archived project cannot be changed',
      }).ok,
    ).toBe(false);
  });
});

describe('browser research workspace eligibility', () => {
  test('requires authorized scoped research or engineering participant and eligible version', () => {
    const snapshot = repo.initial();
    const d = repo.detail(snapshot, casey, 'efficient-inference')!;
    const e = d.project.experiments.find((record) => record.id === 'browser-evaluation')!;
    const reason = (experiment = e, usable = true) =>
      workspaceEligibility(d.project, experiment, d.role, d.scope, casey, usable);
    expect(reason()).toBeNull();
    expect(reason(e, false)).toMatch(/blocked/);
    expect(reason({ ...e, stage: 'Draft' })).toMatch(/authorization/);
    expect(reason({ ...e, contributors: ['jordan'] })).toMatch(/assigned/);
    expect(
      workspaceEligibility({ ...d.project, status: 'archived' }, e, d.role, d.scope, casey, true),
    ).toMatch(/archived/);
    expect(workspaceEligibility(d.project, e, d.role, d.scope, atlas, true)).toMatch(
      /authorized project/,
    );
    for (const a of [jordan, riley]) {
      const other = repo.detail(snapshot, a, d.project.id)!;
      expect(
        workspaceEligibility(other.project, e, other.role, other.scope, a, true),
      ).not.toBeNull();
    }
    expect(workspaceEligibility(d.project, e, d.role, d.scope, guest, true)).not.toBeNull();
  });
});
