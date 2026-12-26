import type {
  AssignableRole,
  MembershipRole,
  PreviewState,
  WorkspaceScope,
} from '@neumae/contracts';

export const roleLabels: Record<MembershipRole, string> = {
  owner: 'Owner',
  administrator: 'Administrator',
  'billing-administrator': 'Billing administrator',
  developer: 'Developer',
  researcher: 'Researcher',
  'data-steward': 'Data steward',
  member: 'Member',
  viewer: 'Viewer',
};
export const assignableRoles = Object.keys(roleLabels).filter(
  (role): role is AssignableRole => role !== 'owner',
);
export function isAssignableRole(value: string): value is AssignableRole {
  return assignableRoles.includes(value as AssignableRole);
}
export function canManage(role: MembershipRole) {
  return role === 'owner' || role === 'administrator';
}
export function accessibleWorkspaces(state: PreviewState) {
  if (!state.identityId) return [];
  return state.workspaces.flatMap((workspace) => {
    const membership = state.memberships.find(
      (m) => m.tenantId === workspace.tenantId && m.identityId === state.identityId,
    );
    const tenant = state.tenants.find((t) => t.id === workspace.tenantId);
    return membership && tenant ? [{ workspace, tenant, membership }] : [];
  });
}
export function scopeKey(scope: WorkspaceScope) {
  return [scope.identityId, scope.tenantId, scope.workspaceId].join(':');
}
export function resolveScope(
  state: PreviewState,
  scope: WorkspaceScope | null,
  requireActive = true,
) {
  if (
    !scope ||
    scope.identityId !== state.identityId ||
    (requireActive && (!state.active || scopeKey(state.active) !== scopeKey(scope)))
  )
    return null;
  return (
    accessibleWorkspaces(state).find(
      (r) => r.workspace.id === scope.workspaceId && r.tenant.id === scope.tenantId,
    ) || null
  );
}
export function makeScope(
  identityId: string,
  tenantId: string,
  workspaceId: string,
): WorkspaceScope {
  return { identityId, tenantId, workspaceId };
}
export function scopedView(state: PreviewState, workspaceId: string) {
  const resolved = resolveScope(state, state.active);
  if (!resolved || resolved.workspace.id !== workspaceId) return null;
  const members = state.memberships
    .filter((m) => m.tenantId === resolved.tenant.id)
    .map((m) => ({ membership: m, person: state.identities.find((i) => i.id === m.identityId) }));
  return {
    ...resolved,
    members,
    invitations: state.invitations.filter((i) => i.tenantId === resolved.tenant.id),
  };
}
export function validName(value: string) {
  return value.trim().length >= 2 && value.trim().length <= 64;
}

export const workspaceSections = [
  'overview',
  'settings',
  'members',
  'permissions',
  'invitations',
] as const;
export type WorkspaceSection = (typeof workspaceSections)[number];
