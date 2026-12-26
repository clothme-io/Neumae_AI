/** UI-only contract, v0.1. No production endpoints or authorization implied. */
export const onboardingPaths = [
  'community-member',
  'evaluation-contributor',
  'personal',
  'family',
  'researcher',
  'engineer',
  'data-contributor',
  'developer',
  'team',
  'enterprise',
  'academic',
] as const;
export type OnboardingPath = (typeof onboardingPaths)[number];
export type Product = 'personal' | 'labs' | 'cloud' | 'enterprise' | 'developer';
export type TenantKind = 'personal' | 'organization' | 'institution' | 'community';
export const membershipRoles = [
  'owner',
  'administrator',
  'billing-administrator',
  'developer',
  'researcher',
  'data-steward',
  'member',
  'viewer',
] as const;
export type MembershipRole = (typeof membershipRoles)[number];
export type AssignableRole = Exclude<MembershipRole, 'owner'>;
export type PreviewIdentity = Readonly<{
  id: string;
  displayName: string;
  email: string;
  synthetic: true;
  defaultExperience?: OnboardingPath;
}>;
export type Tenant = Readonly<{ id: string; name: string; kind: TenantKind }>;
export type Workspace = Readonly<{ id: string; tenantId: string; name: string; product: Product }>;
export type Membership = Readonly<{
  id: string;
  tenantId: string;
  identityId: string;
  role: MembershipRole;
}>;
export type Invitation = Readonly<{
  id: string;
  tenantId: string;
  email: string;
  role: AssignableRole;
  state: 'pending' | 'revoked';
}>;
export type WorkspaceScope = Readonly<{
  identityId: string;
  tenantId: string;
  workspaceId: string;
}>;
export type OnboardingDraft = Readonly<{
  path: OnboardingPath;
  workspaceName: string;
  focus: string;
  preference: string;
}>;
export type PreviewState = Readonly<{
  identityId: string | null;
  pendingIdentity: PreviewIdentity | null;
  active: WorkspaceScope | null;
  identities: readonly PreviewIdentity[];
  tenants: readonly Tenant[];
  workspaces: readonly Workspace[];
  memberships: readonly Membership[];
  invitations: readonly Invitation[];
  interests: readonly (OnboardingDraft & { workspaceId: string })[];
}>;
export type PreviewCommand =
  | { type: 'sign-in'; identityId: string }
  | { type: 'sign-out' }
  | { type: 'register'; id: string; displayName: string; email: string }
  | { type: 'verify-registration'; code: string }
  | { type: 'switch'; scope: WorkspaceScope }
  | { type: 'complete-onboarding'; draft: OnboardingDraft; id: string }
  | {
      type: 'create-organization';
      name: string;
      product: 'cloud' | 'enterprise' | 'labs';
      id: string;
    }
  | { type: 'join'; code: string }
  | { type: 'rename'; scope: WorkspaceScope; name: string }
  | { type: 'invite'; scope: WorkspaceScope; email: string; role: AssignableRole; id: string }
  | { type: 'revoke'; scope: WorkspaceScope; invitationId: string }
  | { type: 'change-role'; scope: WorkspaceScope; membershipId: string; role: AssignableRole };
export type PreviewResult =
  { ok: true; state: PreviewState; message: string } | { ok: false; error: string };
