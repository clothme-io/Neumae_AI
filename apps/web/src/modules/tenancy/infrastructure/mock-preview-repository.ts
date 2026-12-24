import type {
  PreviewCommand,
  PreviewResult,
  PreviewState,
  Product,
  TenantKind,
  OnboardingDraft,
} from '@neumae/contracts';
import type { PreviewRepository } from '../application/preview-repository';
import { initialPreview } from './fixtures';
import { onboardingTargets } from '../domain/onboarding-target';
import { canManage, resolveScope, validName, isAssignableRole } from '../domain/workspace';
function ok(state: PreviewState, message: string): PreviewResult {
  return { ok: true, state, message };
}
function fail(error: string): PreviewResult {
  return { ok: false, error };
}
function create(
  state: PreviewState,
  id: string,
  name: string,
  product: Product,
  kind: TenantKind,
  draft?: OnboardingDraft,
): PreviewResult {
  const identityId = state.identityId;
  if (!identityId || !validName(name) || !id || state.workspaces.some((w) => w.id === id))
    return fail('Choose a valid synthetic workspace name.');
  const existingTenant =
    kind === 'personal'
      ? state.tenants.find(
          (t) =>
            t.kind === 'personal' &&
            state.memberships.some(
              (m) => m.tenantId === t.id && m.identityId === identityId && m.role === 'owner',
            ),
        )
      : undefined;
  const tenantId = existingTenant?.id ?? `tenant-${id}`;
  const tenant = existingTenant ?? { id: tenantId, name: name.trim(), kind };
  const membership = kind === 'community' ? 'member' : 'owner';
  const existingWorkspace =
    kind === 'personal' &&
    product === 'personal' &&
    state.workspaces.find((w) => w.tenantId === tenantId && w.product === 'personal');
  const workspace = existingWorkspace || { id, tenantId, name: name.trim(), product };
  return ok(
    {
      ...state,
      tenants: existingTenant ? state.tenants : [...state.tenants, tenant],
      workspaces: existingWorkspace ? state.workspaces : [...state.workspaces, workspace],
      memberships: existingTenant
        ? state.memberships
        : [
            ...state.memberships,
            { id: `membership-${id}`, tenantId, identityId, role: membership },
          ],
      active: { identityId, tenantId, workspaceId: workspace.id },
      interests: draft
        ? [
            ...state.interests.filter((i) => i.workspaceId !== workspace.id),
            { ...draft, workspaceId: workspace.id },
          ]
        : state.interests,
    },
    'Preview workspace ready.',
  );
}
function apply(state: PreviewState, command: PreviewCommand): PreviewResult {
  if (command.type === 'register') {
    const base = initialPreview(null);
    const email = command.email.trim().toLowerCase();
    if (
      !validName(command.displayName) ||
      !/^[a-z0-9._%+-]+@example\.test$/i.test(email) ||
      !command.id ||
      base.identities.some((i) => i.email === email || i.id === command.id)
    )
      return fail('Use a fictional name and a new @example.test email.');
    return ok(
      {
        ...base,
        pendingIdentity: {
          id: command.id,
          displayName: command.displayName.trim(),
          email,
          synthetic: true,
        },
      },
      'Fictional account awaiting verification.',
    );
  }
  if (command.type === 'verify-registration') {
    if (!state.pendingIdentity || command.code.trim() !== '123456')
      return fail('Create a demo account and enter the sample code 123456.');
    const identity = state.pendingIdentity;
    return ok(
      {
        ...state,
        pendingIdentity: null,
        identities: [...state.identities, identity],
        identityId: identity.id,
        active: null,
      },
      'Demo account verified.',
    );
  }
  if (command.type === 'sign-out')
    return ok(initialPreview(null), 'Preview signed out; local changes cleared.');
  if (command.type === 'sign-in') {
    if (!initialPreview(null).identities.some((i) => i.id === command.identityId))
      return fail('Choose a demo identity.');
    return ok(
      initialPreview(command.identityId),
      'Demo identity selected; previous local changes cleared.',
    );
  }
  if (!state.identityId) return fail('Start a demo session first.');
  if (command.type === 'switch') {
    if (!resolveScope(state, command.scope, false))
      return fail('That workspace is not available to this demo identity.');
    return ok({ ...state, active: command.scope }, 'Workspace switched.');
  }
  if (command.type === 'complete-onboarding') {
    const path = command.draft.path;
    const target = onboardingTargets[path];
    if (!target) return fail('Choose an onboarding path.');
    return create(
      state,
      command.id,
      command.draft.workspaceName,
      target.product,
      target.kind,
      command.draft,
    );
  }
  if (command.type === 'create-organization')
    return create(
      state,
      command.id,
      command.name,
      command.product,
      command.product === 'enterprise' ? 'institution' : 'organization',
    );
  if (command.type === 'join') {
    if (command.code.trim().toUpperCase() !== 'RESEARCH-DEMO')
      return fail('Use the synthetic invitation code RESEARCH-DEMO.');
    const tenantId = 'research',
      workspaceId = 'research-labs',
      identityId = state.identityId;
    const existing = state.memberships.some(
      (m) => m.tenantId === tenantId && m.identityId === identityId,
    );
    return ok(
      {
        ...state,
        memberships: existing
          ? state.memberships
          : [
              ...state.memberships,
              { id: `joined-${identityId}`, tenantId, identityId, role: 'researcher' },
            ],
        active: { identityId, tenantId, workspaceId },
      },
      'Synthetic invitation accepted.',
    );
  }
  const context = resolveScope(state, command.scope);
  if (!context || !canManage(context.membership.role))
    return fail('This action is unavailable in the selected workspace.');
  if (command.type === 'rename') {
    if (!validName(command.name)) return fail('Enter 2–64 characters.');
    return ok(
      {
        ...state,
        workspaces: state.workspaces.map((w) =>
          w.id === context.workspace.id ? { ...w, name: command.name.trim() } : w,
        ),
      },
      'Workspace name updated locally.',
    );
  }
  if (context.tenant.kind === 'personal')
    return fail('Personal tenants cannot invite organization members in this preview.');
  if (command.type === 'invite') {
    if (
      !/^[a-z0-9._%+-]+@example\.test$/i.test(command.email.trim()) ||
      !isAssignableRole(command.role)
    )
      return fail('Use a synthetic @example.test email and an assignable role.');
    const email = command.email.trim().toLowerCase();
    if (
      state.invitations.some(
        (i) => i.tenantId === context.tenant.id && i.email === email && i.state === 'pending',
      )
    )
      return fail('A pending invitation already exists.');
    return ok(
      {
        ...state,
        invitations: [
          ...state.invitations,
          {
            id: command.id,
            tenantId: context.tenant.id,
            email,
            role: command.role,
            state: 'pending',
          },
        ],
      },
      'Invitation drafted locally. No email sent.',
    );
  }
  if (command.type === 'revoke') {
    if (
      !state.invitations.some(
        (i) =>
          i.id === command.invitationId &&
          i.tenantId === context.tenant.id &&
          i.state === 'pending',
      )
    )
      return fail('Invitation not found in this workspace.');
    return ok(
      {
        ...state,
        invitations: state.invitations.map((i) =>
          i.id === command.invitationId ? { ...i, state: 'revoked' } : i,
        ),
      },
      'Invitation revoked locally.',
    );
  }
  if (command.type === 'change-role') {
    const target = state.memberships.find(
      (m) => m.id === command.membershipId && m.tenantId === context.tenant.id,
    );
    if (
      !target ||
      target.role === 'owner' ||
      target.identityId === state.identityId ||
      !isAssignableRole(command.role)
    )
      return fail('This membership cannot be changed.');
    return ok(
      {
        ...state,
        memberships: state.memberships.map((m) =>
          m.id === target.id ? { ...m, role: command.role } : m,
        ),
      },
      'Role updated locally.',
    );
  }
  return fail('Unsupported preview command.');
}
export const mockPreviewRepository: PreviewRepository = {
  initial: () => initialPreview(null),
  apply,
};
