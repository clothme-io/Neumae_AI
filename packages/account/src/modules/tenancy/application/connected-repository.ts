import type {
  AccountSnapshot,
  AccountContext,
  AccountOnboardingInput,
  AccountSession,
  AccountMembership,
  AccountInvitation,
} from '@neumae/contracts';
export interface ConnectedRepository {
  account(): Promise<AccountSnapshot | null>;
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
