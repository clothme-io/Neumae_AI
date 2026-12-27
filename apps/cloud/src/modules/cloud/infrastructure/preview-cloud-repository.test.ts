import { describe, expect, it } from 'vitest';
import { previewCloudRepository as repo } from './preview-cloud-repository';
import { type CloudResult, type CloudScope } from '../application/cloud-repository';
import { initialInfraPlan } from '../domain/infra-plans';
import { initialStackPreferences } from '../domain/stack-builder';
const scope = { identityId: 'user-a', tenantId: 'tenant-a', workspaceId: 'cloud-a' };
function accepted(result: CloudResult) {
  if (!result.ok) throw new Error(result.reason);
  return result.snapshot;
}
const projectCommand = {
  kind: 'create-project' as const,
  id: 'project',
  name: 'Test',
  type: 'Empty project' as const,
  budget: '100',
};
describe('Cloud preview repository boundary', () => {
  it('rejects absent scopes and prior identities, tenants and workspaces', () => {
    const snapshot = accepted(repo.execute(scope, repo.initial(scope), projectCommand));
    const mismatches: (CloudScope | null)[] = [
      null,
      { ...scope, identityId: 'user-b' },
      { ...scope, tenantId: 'tenant-b' },
      { ...scope, workspaceId: 'cloud-b' },
    ];
    for (const other of mismatches)
      expect(repo.execute(other, snapshot, { kind: 'open-example' })).toEqual({
        ok: false,
        reason: 'scope-unavailable',
      });
    expect(repo.initial({ ...scope, workspaceId: 'cloud-b' }).projects).toEqual([]);
    expect(repo.execute(scope, repo.initial(null), projectCommand)).toEqual({
      ok: false,
      reason: 'scope-unavailable',
    });
  });
  it('accepts a single typed plan and rejects duplicates and missing projects', () => {
    const snapshot = accepted(repo.execute(scope, repo.initial(scope), projectCommand));
    const command = {
      kind: 'save-infrastructure' as const,
      id: 'service',
      projectId: 'project',
      environment: 'Development' as const,
      plan: { ...initialInfraPlan('virtual'), name: 'Server', budget: '10' },
    };
    const updated = accepted(repo.execute(scope, snapshot, command));
    expect(snapshot.projects[0].services).toEqual([]);
    expect(updated.projects[0].services[0]).toMatchObject({
      id: 'service',
      state: 'planned',
      environment: 'Development',
    });
    expect(repo.execute(scope, updated, command)).toEqual({ ok: false, reason: 'invalid-input' });
    expect(repo.execute(scope, updated, { ...command, projectId: 'other' })).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(
      repo.execute(scope, snapshot, { ...command, plan: { ...command.plan, budget: '-1' } }),
    ).toEqual({ ok: false, reason: 'invalid-input' });
  });
  it('saves stack blueprints only in the selected scope and environment, with no service mutations', () => {
    const snapshot = accepted(repo.execute(scope, repo.initial(scope), projectCommand));
    const command = {
      kind: 'save-stack' as const,
      id: 'stack',
      projectId: 'project',
      environment: 'Staging' as const,
      prefs: { ...initialStackPreferences('kubernetes-backend', '100'), name: 'Backend' },
    };
    expect(repo.execute({ ...scope, tenantId: 'other' }, snapshot, command)).toEqual({
      ok: false,
      reason: 'scope-unavailable',
    });
    const updated = accepted(repo.execute(scope, snapshot, command));
    expect(updated.projects[0].services).toEqual([]);
    expect(updated.projects[0].stackDrafts?.[0]).toMatchObject({
      environment: 'Staging',
      defaultMarkup: '25',
    });
    expect(repo.execute(scope, updated, command)).toEqual({ ok: false, reason: 'invalid-input' });
    expect(
      repo.execute(scope, snapshot, {
        ...command,
        prefs: { ...command.prefs, markupPreference: '5' },
      }),
    ).toEqual({ ok: false, reason: 'invalid-input' });
  });
  it('preserves marketplace and template scoping and treats an unchanged budget as success', () => {
    const snapshot = accepted(repo.execute(scope, repo.initial(scope), projectCommand));
    expect(
      repo.execute(scope, snapshot, {
        kind: 'save-budget',
        projectId: 'project',
        budget: '100',
        threshold: '80',
      }),
    ).toEqual({ ok: true, snapshot });
    const handoff = accepted(
      repo.execute(scope, snapshot, {
        kind: 'prepare-marketplace',
        id: 'draft',
        projectId: 'project',
        environment: 'Development',
        input: { kind: 'virtual', region: 'Canada', budget: '40', provider: 'Hetzner' },
      }),
    );
    expect(handoff.marketplaceDraft).toMatchObject({
      id: 'draft',
      projectId: 'project',
      environment: 'Development',
    });
    const completed = accepted(
      repo.execute(scope, handoff, {
        kind: 'save-template',
        id: 'recipe',
        projectId: 'project',
        environment: 'Staging',
        templateId: 'web-stack',
        prefs: { name: 'Web', region: 'Canada', monthlyBudget: '50', trainingBudget: '' },
      }),
    );
    expect(completed.projects[0].services).toHaveLength(3);
    expect(completed.projects[0].services.every((s) => s.environment === 'Staging')).toBe(true);
  });
});
