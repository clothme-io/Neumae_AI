import { describe, it, expect } from 'vitest';
import type { PreviewCommand, PreviewState, WorkspaceScope } from '@neumae/contracts';
import { onboardingPaths } from '@neumae/contracts';
import { initialPreview } from './fixtures';
import { mockPreviewRepository as repo } from './mock-preview-repository';
import { accessibleWorkspaces, scopedView } from '../domain/workspace';
import { onboardingTargets } from '../domain/onboarding-target';
const studio: WorkspaceScope = {
  identityId: 'alex',
  tenantId: 'studio',
  workspaceId: 'studio-cloud',
};
const research: WorkspaceScope = {
  identityId: 'alex',
  tenantId: 'research',
  workspaceId: 'research-labs',
};
function apply(state: PreviewState, command: PreviewCommand) {
  const result = repo.apply(state, command);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
describe('in-memory tenant preview', () => {
  it('starts signed out and denies mutations without a session', () => {
    const state = repo.initial();
    expect(state.identityId).toBeNull();
    expect(accessibleWorkspaces(state)).toHaveLength(0);
    expect(repo.apply(state, { type: 'switch', scope: studio }).ok).toBe(false);
  });
  it('keeps personal and organizational identities distinct', () => {
    const state = initialPreview();
    expect(accessibleWorkspaces(state).map((r) => r.tenant.id)).toEqual([
      'personal-alex',
      'studio',
      'research',
    ]);
    expect(scopedView(state, 'studio-cloud')).toBeNull();
  });
  it('rejects forged identity and tenant scope', () => {
    const state = initialPreview();
    expect(
      repo.apply(state, { type: 'switch', scope: { ...studio, identityId: 'jordan' } }).ok,
    ).toBe(false);
    expect(
      repo.apply(state, { type: 'switch', scope: { ...studio, tenantId: 'research' } }).ok,
    ).toBe(false);
  });
  it('selects only scoped members and invites; denies a stale command after switching', () => {
    const state = apply(initialPreview(), { type: 'switch', scope: studio });
    const view = scopedView(state, 'studio-cloud');
    expect(view?.members.map((r) => r.person?.id)).toEqual(['alex', 'casey']);
    expect(view?.invitations).toHaveLength(1);
    const switched = apply(state, { type: 'switch', scope: research });
    expect(scopedView(switched, 'studio-cloud')).toBeNull();
    expect(scopedView(switched, 'research-labs')?.invitations).toHaveLength(0);
    expect(repo.apply(switched, { type: 'rename', scope: studio, name: 'Stale change' }).ok).toBe(
      false,
    );
  });
  it('denies researcher and viewer mutations', () => {
    const researcher = apply(initialPreview(), { type: 'switch', scope: research });
    expect(
      repo.apply(researcher, {
        type: 'invite',
        scope: research,
        email: 'x@example.test',
        role: 'member',
        id: 'test',
      }).ok,
    ).toBe(false);
    const scope = { identityId: 'jordan', tenantId: 'institute', workspaceId: 'atlas-enterprise' };
    const viewer = apply(initialPreview('jordan'), { type: 'switch', scope });
    expect(repo.apply(viewer, { type: 'rename', scope, name: 'New name' }).ok).toBe(false);
  });
  it('accepts only fictional emails and prevents duplicate invites', () => {
    const state = apply(initialPreview(), { type: 'switch', scope: studio });
    expect(
      repo.apply(state, {
        type: 'invite',
        scope: studio,
        email: 'real@example.com',
        role: 'member',
        id: 'x',
      }).ok,
    ).toBe(false);
    const command = {
      type: 'invite',
      scope: studio,
      email: 'test@example.test',
      role: 'developer',
      id: 'x',
    } as const;
    const invited = apply(state, command);
    expect(repo.apply(invited, command).ok).toBe(false);
    const revoked = apply(invited, { type: 'revoke', scope: studio, invitationId: 'x' });
    expect(scopedView(revoked, 'studio-cloud')?.invitations.find((i) => i.id === 'x')?.state).toBe(
      'revoked',
    );
  });
  it('allows assignable roles but prevents changing owner or other tenants', () => {
    const state = apply(initialPreview(), { type: 'switch', scope: studio });
    expect(
      repo.apply(state, { type: 'change-role', scope: studio, membershipId: 'm2', role: 'viewer' })
        .ok,
    ).toBe(false);
    expect(
      repo.apply(state, { type: 'change-role', scope: studio, membershipId: 'm5', role: 'viewer' })
        .ok,
    ).toBe(false);
    const changed = apply(state, {
      type: 'change-role',
      scope: studio,
      membershipId: 'm3',
      role: 'viewer',
    });
    expect(changed.memberships.find((m) => m.id === 'm3')?.role).toBe('viewer');
  });
  it('clears changes on sign-out and identity change', () => {
    const org = apply(initialPreview(), {
      type: 'create-organization',
      name: 'Example org',
      product: 'cloud',
      id: 'example',
    });
    expect(org.workspaces.some((w) => w.id === 'example')).toBe(true);
    const signedOut = apply(org, { type: 'sign-out' });
    expect(signedOut.active).toBeNull();
    expect(signedOut.workspaces.some((w) => w.id === 'example')).toBe(false);
    const other = apply(org, { type: 'sign-in', identityId: 'jordan' });
    expect(accessibleWorkspaces(other).map((r) => r.tenant.id)).toEqual([
      'personal-jordan',
      'institute',
    ]);
  });
  it('accepts only the synthetic invitation code and does not duplicate membership', () => {
    const state = initialPreview('jordan');
    expect(repo.apply(state, { type: 'join', code: 'invalid' }).ok).toBe(false);
    const joined = apply(state, { type: 'join', code: 'RESEARCH-DEMO' });
    expect(joined.active?.tenantId).toBe('research');
    expect(apply(joined, { type: 'join', code: 'RESEARCH-DEMO' }).memberships.length).toBe(
      joined.memberships.length,
    );
  });
  it.each(onboardingPaths)('completes %s with the expected tenant/product', (path) => {
    const state = apply(initialPreview(), {
      type: 'complete-onboarding',
      draft: {
        path,
        workspaceName: 'Example workspace',
        focus: 'Synthetic focus',
        preference: 'Synthetic preference',
      },
      id: 'working-example',
    });
    const view = scopedView(state, state.active!.workspaceId);
    expect(view?.workspace.product).toBe(onboardingTargets[path].product);
    expect(view?.tenant.kind).toBe(onboardingTargets[path].kind);
    if (['personal', 'family', 'developer'].includes(path))
      expect(view?.tenant.id).toBe('personal-alex');
    if (['researcher', 'engineer', 'data-contributor'].includes(path))
      expect(view?.membership.role).toBe('member');
  });
});

describe('fresh demo account', () => {
  it('requires verification, creates no workspace before onboarding and clears on sign-out', () => {
    const start = repo.initial();
    expect(repo.apply(start, { type: 'verify-registration', code: '123456' }).ok).toBe(false);
    expect(
      repo.apply(start, {
        type: 'register',
        id: 'new',
        displayName: 'Jamie Example',
        email: 'alex@example.test',
      }).ok,
    ).toBe(false);
    const pending = apply(start, {
      type: 'register',
      id: 'new',
      displayName: 'Jamie Example',
      email: 'jamie@example.test',
    });
    expect(pending.identityId).toBeNull();
    expect(pending.pendingIdentity?.id).toBe('new');
    expect(repo.apply(pending, { type: 'verify-registration', code: '111111' }).ok).toBe(false);
    const verified = apply(pending, { type: 'verify-registration', code: '123456' });
    expect(verified.identityId).toBe('new');
    expect(verified.pendingIdentity).toBeNull();
    expect(accessibleWorkspaces(verified)).toHaveLength(0);
    const done = apply(verified, {
      type: 'complete-onboarding',
      id: 'new-workspace',
      draft: {
        path: 'family',
        workspaceName: 'Family demo',
        focus: 'Learning',
        preference: 'Independent profiles later',
      },
    });
    expect(done.active?.workspaceId).toBe('new-workspace');
    expect(done.interests[0]).toMatchObject({ workspaceId: 'new-workspace', path: 'family' });
    expect(apply(done, { type: 'sign-out' }).identities.some((i) => i.id === 'new')).toBe(false);
  });
});
