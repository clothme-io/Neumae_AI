import type {
  AccountSnapshot,
  AccountContext,
  AccountOnboardingInput,
  AccountSession,
  AccountMembership,
  AccountInvitation,
  AccountCreateOrganization,
  AccountCreateWorkspace,
  AccountWorkspace,
  AccountInvitationSummary,
} from '@neumae/contracts';
export interface ConnectedRepository {
  account(): Promise<AccountSnapshot | null>;
  createOrganization(input: AccountCreateOrganization): Promise<AccountContext>;
  createWorkspace(tenant: string, input: AccountCreateWorkspace): Promise<AccountWorkspace>;
  workspace(tenant: string, workspace: string): Promise<AccountWorkspace>;
  renameTenant(tenant: string, name: string): Promise<void>;
  renameWorkspace(tenant: string, workspace: string, name: string): Promise<void>;
  invitations(tenant: string): Promise<ReadonlyArray<AccountInvitationSummary>>;
  removeMember(tenant: string, id: string): Promise<void>;
  revokeWorkspace(tenant: string, workspace: string, identity: string): Promise<void>;
  complete(input: AccountOnboardingInput): Promise<AccountContext>;
  logout(): Promise<void>;
  sessions(): Promise<ReadonlyArray<AccountSession>>;
  revokeSession(id: string): Promise<void>;
  members(tenant: string): Promise<ReadonlyArray<AccountMembership>>;
  invite(tenant: string, email: string, role: string): Promise<AccountInvitation>;
  accept(code: string): Promise<void>;
  revokeInvitation(tenant: string, id: string): Promise<void>;
  changeRole(tenant: string, id: string, role: string): Promise<void>;
  grant(tenant: string, workspace: string, identity: string): Promise<void>;
}
