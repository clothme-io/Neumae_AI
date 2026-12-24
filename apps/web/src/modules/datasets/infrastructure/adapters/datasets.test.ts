import { describe, test, expect } from 'vitest';
import type {
  ContributorProfile,
  DatasetCommand,
  DatasetDraft,
  DatasetExample,
  ResearchOwner,
} from '@neumae/contracts';
import type { DatasetActor, DatasetProjectAccess, DatasetProjectPort } from '../../domain/dataset';
import type { DatasetSnapshot } from '../../application/ports/dataset-repository';
import { mockDatasetRepository as repo } from './mock-dataset-repository';
import { parseImport, sampleCsv, maxImportRows } from '../../domain/import';

const research: ResearchOwner = {
  tenantId: 'research',
  workspaceId: 'research-labs',
  label: 'Research Collective',
  kind: 'community',
};
const atlas: ResearchOwner = {
  tenantId: 'institute',
  workspaceId: 'atlas-enterprise',
  label: 'Atlas Institute',
  kind: 'institution',
};
function person(
  id: string,
  owner: ResearchOwner = {
    tenantId: 'personal-' + id,
    workspaceId: id + '-personal',
    label: id + ' workspace',
    kind: 'personal',
  },
): DatasetActor {
  const primary = id === 'jordan' ? 'data-contributor' : id === 'riley' ? 'researcher' : 'engineer';
  const profile: ContributorProfile = {
    identityId: id,
    displayName: id,
    disciplines: [primary],
    primary,
    biography: '',
    expertise: 'Example',
    level: 1,
    founding: false,
    maintainer: false,
    publicProfile: false,
  };
  return {
    identityId: id,
    name: id,
    profile,
    active: { identityId: id, tenantId: owner.tenantId, workspaceId: owner.workspaceId },
    owner,
    canCreate: true,
  };
}
const guest: DatasetActor = {
  identityId: null,
  name: 'Guest',
  profile: null,
  active: null,
  owner: null,
  canCreate: false,
};
const casey = person('casey', research),
  jordan = person('jordan'),
  riley = person('riley'),
  caseyAtlas = person('casey', atlas);
const draft: DatasetDraft = {
  name: 'Fictional dataset',
  description: 'Synthetic question and answer examples.',
  category: 'Science',
  language: 'English',
  kind: 'Question and answer',
  visibility: 'community',
  projectId: '',
  permittedUses: ['evaluation'],
  open: true,
};
const sample: DatasetExample = {
  input: 'Explain fictional concept C',
  output: 'Example response C',
  explanation: 'Synthetic explanation only.',
  source: 'Fictional source created for test',
  rights: 'original',
  permittedUses: ['evaluation'],
};
function projects(
  actor: DatasetActor,
  enabled = true,
  owner = research,
  id = 'efficient-inference',
): DatasetProjectPort {
  const p: DatasetProjectAccess | null =
    actor.active && enabled
      ? {
          scope: {
            ...actor.active,
            projectId: id,
            ownerTenantId: owner.tenantId,
            ownerWorkspaceId: owner.workspaceId,
          },
          owner,
          name: 'Sample project',
          visibility: owner.kind === 'institution' ? 'private' : 'public',
          active: true,
          reviewerIds: ['riley'],
          experimentIds: ['baseline-comparison', 'draft-exp'],
          writableExperimentIds: actor.identityId === 'casey' ? ['draft-exp'] : [],
        }
      : null;
  return { get: (i) => (p && i === p.scope.projectId ? p : null), projects: () => (p ? [p] : []) };
}
function scope(s: DatasetSnapshot, a: DatasetActor, id = 'math-reasoning', p = projects(a)) {
  const result = repo.detail(s, a, p, id)?.scope;
  if (!result) throw Error('Missing dataset scope');
  return result;
}
function act(s: DatasetSnapshot, a: DatasetActor, c: DatasetCommand, p = projects(a)) {
  const r = repo.execute(s, a, p, c);
  if (!r.ok) throw Error(r.error);
  return r.snapshot;
}
describe('dataset scopes and independent contribution lifecycle', () => {
  test('public-only discovery, community and project access, institutional isolation', () => {
    const s = repo.initial();
    expect(repo.directory(s, guest, projects(guest)).map((d) => d.id)).toEqual(['math-reasoning']);
    expect(repo.detail(s, guest, projects(guest), 'math-reasoning')?.contributions).toEqual([]);
    expect(repo.detail(s, guest, projects(guest), 'math-reasoning')?.records).toHaveLength(2);
    expect(repo.detail(s, jordan, projects(jordan, false), 'efficient-evaluation')).toBeNull();
    expect(repo.detail(s, jordan, projects(jordan), 'efficient-evaluation')?.role).toBe(
      'contributor',
    );
    expect(repo.detail(s, jordan, projects(jordan), 'atlas-private-data')).toBeNull();
    expect(
      repo.detail(s, person('casey'), projects(person('casey')), 'atlas-private-data'),
    ).toBeNull();
    expect(repo.detail(s, caseyAtlas, projects(caseyAtlas), 'atlas-private-data')?.role).toBe(
      'owner',
    );
    expect(
      repo.directory(s, { ...jordan, profile: null }, projects(jordan)).map((d) => d.id),
    ).toEqual(['math-reasoning']);
  });
  test('rejects stale scope, guessed resource owner and unauthorized creation', () => {
    const s = repo.initial(),
      sc = scope(s, jordan),
      c: DatasetCommand = {
        type: 'draft',
        scope: sc,
        id: 'new-record',
        operation: 'add',
        targetId: '',
        example: sample,
      };
    expect(repo.execute(s, riley, projects(riley), c).ok).toBe(false);
    expect(
      repo.execute(s, jordan, projects(jordan), {
        ...c,
        scope: { ...sc, ownerTenantId: 'institute' },
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(
        s,
        { ...jordan, active: { ...jordan.active!, workspaceId: 'other' } },
        projects(jordan),
        c,
      ).ok,
    ).toBe(false);
    const create: DatasetCommand = { type: 'create', scope: casey.active!, id: 'new-data', draft };
    expect(repo.execute(s, { ...casey, profile: null }, projects(casey), create).ok).toBe(false);
    expect(repo.execute(s, { ...casey, canCreate: false }, projects(casey), create).ok).toBe(false);
    expect(
      repo.execute(s, caseyAtlas, projects(caseyAtlas), { ...create, scope: caseyAtlas.active! })
        .ok,
    ).toBe(false);
    const n = act(s, casey, create);
    expect(repo.detail(n, casey, projects(casey), 'new-data')?.canManage).toBe(true);
  });
  test('data-only contributor can draft, submit, validate, and independently reviewed publication preserves snapshot', () => {
    let s = repo.initial();
    const j = scope(s, jordan),
      owner = scope(s, casey),
      rev = scope(s, riley);
    s = act(s, jordan, {
      type: 'draft',
      scope: j,
      id: 'new-record',
      operation: 'add',
      targetId: '',
      example: sample,
    });
    expect(repo.detail(s, guest, projects(guest), 'math-reasoning')?.records).toHaveLength(2);
    expect(
      repo.execute(s, jordan, projects(jordan), {
        type: 'review',
        scope: j,
        id: 'new-record',
        decision: 'Approved',
        note: 'Self review.',
      }).ok,
    ).toBe(false);
    s = act(s, jordan, { type: 'submit', scope: j, id: 'new-record' });
    s = act(s, jordan, { type: 'validate', scope: j, id: 'new-record' });
    expect(repo.reviews(s, riley, projects(riley)).some((c) => c.id === 'new-record')).toBe(true);
    expect(
      repo.execute(s, casey, projects(casey), {
        type: 'review',
        scope: owner,
        id: 'new-record',
        decision: 'Approved',
        note: 'Owner cannot approve.',
      }).ok,
    ).toBe(false);
    s = act(s, riley, {
      type: 'review',
      scope: rev,
      id: 'new-record',
      decision: 'Approved',
      note: 'Synthetic original evidence reviewed.',
    });
    const before = repo.detail(
      s,
      casey,
      projects(casey),
      'math-reasoning',
      'math-reasoning-v1',
    )!.records;
    s = act(s, casey, {
      type: 'publish',
      scope: owner,
      versionId: 'math-v2',
      summary: 'Add independently reviewed examples.',
    });
    const view = repo.detail(s, casey, projects(casey), 'math-reasoning')!;
    expect(view.summary.versionNumber).toBe(2);
    expect(view.records).toHaveLength(4);
    expect(view.versions[0].changes.added).toBe(2);
    expect(view.versions[0].permittedUses).toEqual(['evaluation']);
    expect(
      repo.detail(s, casey, projects(casey), 'math-reasoning', 'math-reasoning-v1')?.records,
    ).toEqual(before);
    expect(
      repo.contributions(s, jordan, projects(jordan)).find((c) => c.id === 'new-record')
        ?.includedIn,
    ).toBe('math-v2');
  });
  test('duplicate structural validation requests changes, revision may be resubmitted and quarantined', () => {
    let s = repo.initial();
    const j = scope(s, jordan),
      r = scope(s, riley);
    s = act(s, jordan, {
      type: 'draft',
      scope: j,
      id: 'duplicate',
      operation: 'add',
      targetId: '',
      example: { ...sample, input: ' What is 2 + 3? ' },
    });
    s = act(s, jordan, { type: 'submit', scope: j, id: 'duplicate' });
    s = act(s, jordan, { type: 'validate', scope: j, id: 'duplicate' });
    expect(
      repo.contributions(s, jordan, projects(jordan)).find((c) => c.id === 'duplicate')?.status,
    ).toBe('Changes requested');
    s = act(s, jordan, { type: 'edit', scope: j, id: 'duplicate', example: sample });
    s = act(s, jordan, { type: 'submit', scope: j, id: 'duplicate' });
    s = act(s, jordan, { type: 'validate', scope: j, id: 'duplicate' });
    s = act(s, riley, {
      type: 'review',
      scope: r,
      id: 'duplicate',
      decision: 'Quarantined',
      note: 'Fictional provenance issue requires quarantine.',
    });
    expect(
      repo.contributions(s, jordan, projects(jordan)).find((c) => c.id === 'duplicate')?.status,
    ).toBe('Quarantined');
  });
  test('reviewer grant is separate, self assignment is denied, private reviewer invitations unavailable', () => {
    let s = repo.initial();
    const own = scope(s, casey);
    expect(
      repo.execute(s, casey, projects(casey), {
        type: 'grant-reviewer',
        scope: own,
        identityId: 'casey',
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(s, jordan, projects(jordan), {
        type: 'grant-reviewer',
        scope: scope(s, jordan),
        identityId: 'jordan',
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(s, caseyAtlas, projects(caseyAtlas), {
        type: 'grant-reviewer',
        scope: scope(s, caseyAtlas, 'atlas-private-data'),
        identityId: 'riley',
      }).ok,
    ).toBe(false);
    s = act(s, casey, { type: 'grant-reviewer', scope: own, identityId: 'jordan' });
    expect(
      repo.execute(s, casey, projects(casey), {
        type: 'assign',
        scope: own,
        id: 'math-pending',
        reviewerId: 'jordan',
      }).ok,
    ).toBe(false);
  });
  test('version pin validates purpose, exact project and ownership; withdrawal blocks new use and preserves history', () => {
    let s = repo.initial();
    const p = projects(casey),
      sc = p.get('efficient-inference')!.scope;
    const c: DatasetCommand = {
      type: 'link',
      scope: sc,
      experimentId: 'draft-exp',
      datasetId: 'math-reasoning',
      versionId: 'math-reasoning-v1',
      purpose: 'evaluation',
    };
    expect(
      repo
        .options(s, casey, p, 'efficient-inference', 'draft-exp')
        .some((o) => o.datasetId === 'math-reasoning' && o.purpose === 'training'),
    ).toBe(false);
    expect(repo.execute(s, casey, p, { ...c, purpose: 'training' }).ok).toBe(false);
    expect(repo.execute(s, casey, p, { ...c, experimentId: 'baseline-comparison' }).ok).toBe(false);
    expect(
      repo.execute(s, casey, p, { ...c, scope: { ...sc, ownerTenantId: 'institute' } }).ok,
    ).toBe(false);
    expect(
      repo.execute(s, casey, p, {
        ...c,
        datasetId: 'atlas-private-data',
        versionId: 'atlas-private-data-v1',
      }).ok,
    ).toBe(false);
    const wrong = projects(casey, true, research, 'other-project');
    expect(
      repo.execute(s, casey, wrong, {
        ...c,
        scope: wrong.get('other-project')!.scope,
        datasetId: 'efficient-evaluation',
        versionId: 'efficient-evaluation-v1',
      }).ok,
    ).toBe(false);
    s = act(s, casey, c, p);
    expect(repo.links(s, casey, p, 'efficient-inference', 'draft-exp').at(-1)?.usable).toBe(true);
    s = act(s, casey, {
      type: 'withdraw-version',
      scope: scope(s, casey),
      versionId: 'math-reasoning-v1',
      reason: 'Fictional rights dispute.',
    });
    expect(repo.links(s, casey, p, 'efficient-inference', 'draft-exp').at(-1)?.usable).toBe(false);
    expect(
      repo
        .options(s, casey, p, 'efficient-inference', 'draft-exp')
        .some((o) => o.datasetId === 'math-reasoning'),
    ).toBe(false);
    expect(repo.detail(s, casey, p, 'math-reasoning', 'math-reasoning-v1')?.records).toEqual([]);
  });
  test('authorized public evaluation can be referenced by private institutional research without exposing private datasets', () => {
    const s = repo.initial(),
      p = projects(caseyAtlas, true, atlas, 'private-research');
    const options = repo.options(s, caseyAtlas, p, 'private-research', 'draft-exp');
    expect(
      options.some((o) => o.datasetId === 'math-reasoning' && o.purpose === 'evaluation'),
    ).toBe(true);
    expect(options.some((o) => o.datasetId === 'atlas-private-data')).toBe(true);
    expect(options.some((o) => o.datasetId === 'multilingual-instruction')).toBe(false);
    const c: DatasetCommand = {
      type: 'link',
      scope: p.get('private-research')!.scope,
      experimentId: 'draft-exp',
      datasetId: 'atlas-private-data',
      versionId: 'atlas-private-data-v1',
      purpose: 'evaluation',
    };
    const n = act(s, caseyAtlas, c, p);
    expect(repo.links(n, caseyAtlas, p, 'private-research', 'draft-exp').at(-1)?.usable).toBe(true);
    expect(repo.links(n, jordan, projects(jordan, false), 'private-research', 'draft-exp')).toEqual(
      [],
    );
  });
  test('approved corrections replace records, removal is independently reviewed, old snapshots stay unchanged', () => {
    let s = repo.initial();
    const j = scope(s, jordan),
      rev = scope(s, riley),
      own = scope(s, casey);
    for (const c of [
      {
        id: 'correct',
        operation: 'replace' as const,
        targetId: 'math-reasoning-r1',
        example: { ...sample, input: 'What is 2 + 3?', output: '5 (corrected explanation)' },
      },
      {
        id: 'remove',
        operation: 'remove' as const,
        targetId: 'math-reasoning-r2',
        example: {
          ...sample,
          input: 'What is 4 × 3?',
          output: '',
          explanation: 'Fictional removal rationale.',
        },
      },
    ]) {
      s = act(s, jordan, { type: 'draft', scope: j, ...c });
      s = act(s, jordan, { type: 'submit', scope: j, id: c.id });
      s = act(s, jordan, { type: 'validate', scope: j, id: c.id });
      s = act(s, riley, {
        type: 'review',
        scope: rev,
        id: c.id,
        decision: 'Approved',
        note: 'Independently reviewed fictional correction/removal.',
      });
    }
    s = act(s, casey, {
      type: 'publish',
      scope: own,
      versionId: 'revised-v2',
      summary: 'Reviewed additions, correction and removal.',
    });
    const latest = repo.detail(s, casey, projects(casey), 'math-reasoning')!;
    expect(latest.versions[0].changes).toEqual({ added: 1, modified: 1, removed: 1 });
    expect(latest.records.find((r) => r.id === 'math-reasoning-r1')?.output).toBe(
      '5 (corrected explanation)',
    );
    expect(latest.records.some((r) => r.id === 'math-reasoning-r2')).toBe(false);
    expect(
      repo
        .detail(s, casey, projects(casey), 'math-reasoning', 'math-reasoning-v1')
        ?.records.map((r) => r.output),
    ).toEqual(['5', '12']);
  });
  test('bounded import and archive: valid rows become drafts, malformed batches are atomic', () => {
    let s = repo.initial();
    const sc = scope(s, jordan);
    expect(
      repo.execute(s, jordan, projects(jordan), {
        type: 'import',
        scope: sc,
        examples: [
          { id: 'good', example: sample },
          { id: 'bad', example: { ...sample, source: '' } },
        ],
      }).ok,
    ).toBe(false);
    s = act(s, jordan, { type: 'import', scope: sc, examples: [{ id: 'good', example: sample }] });
    expect(
      repo.contributions(s, jordan, projects(jordan)).find((c) => c.id === 'good')?.status,
    ).toBe('Draft');
    s = act(s, casey, { type: 'settings', scope: scope(s, casey), open: false, archived: true });
    expect(
      repo.execute(s, jordan, projects(jordan), { type: 'submit', scope: sc, id: 'good' }).ok,
    ).toBe(false);
    expect(
      repo
        .options(s, casey, projects(casey), 'efficient-inference', 'draft-exp')
        .some((o) => o.datasetId === 'math-reasoning'),
    ).toBe(false);
  });
});
describe('bounded fictional sample parser', () => {
  test('accepts CSV quoted fields, JSON and JSONL with exact text schema', () => {
    expect(parseImport(sampleCsv, 'csv')).toMatchObject({ ok: true, rows: [{}, {}] });
    expect(
      parseImport('input,output,explanation\r\n"a,b","quoted ""word""","explanation\nline"', 'csv'),
    ).toMatchObject({
      ok: true,
      rows: [{ input: 'a,b', output: 'quoted "word"', explanation: 'explanation\nline' }],
    });
    const row = { input: 'Example', output: 'Answer', explanation: 'Fictional evidence' };
    expect(parseImport(JSON.stringify([row]), 'json')).toEqual({ ok: true, rows: [row] });
    expect(parseImport(JSON.stringify(row) + '\n' + JSON.stringify(row), 'jsonl')).toEqual({
      ok: true,
      rows: [row, row],
    });
  });
  test('rejects extra fields, invalid JSON, malformed CSV, oversized samples and excessive rows', () => {
    expect(
      parseImport('[{"input":"a","output":"b","explanation":"c","secret":"d"}]', 'json').ok,
    ).toBe(false);
    expect(parseImport('{ bad', 'json').ok).toBe(false);
    expect(parseImport('input,output,explanation\n"unclosed,b,c', 'csv').ok).toBe(false);
    expect(parseImport('x'.repeat(65537), 'csv').ok).toBe(false);
    expect(
      parseImport(
        JSON.stringify(
          Array(maxImportRows + 1).fill({ input: 'a', output: 'b', explanation: 'c' }),
        ),
        'json',
      ).ok,
    ).toBe(false);
  });
});
