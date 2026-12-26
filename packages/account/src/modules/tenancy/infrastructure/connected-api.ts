import type { ConnectedRepository } from '../application/connected-repository';
import type {
  AccountSnapshot,
  AccountContext,
  AccountSession,
  AccountMembership,
  AccountInvitation,
  AccountWorkspace,
  AccountInvitationSummary,
} from '@neumae/contracts';
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/account/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    // Never display upstream payloads or URLs.
    const errors: Record<number, string> = {
      400: 'Check your input and try again.',
      401: 'Your session has ended. Log in again.',
      403: 'Access denied. Privileged actions may require multifactor authentication.',
      404: 'This resource is unavailable.',
      409: 'That request conflicts with an existing record.',
      503: 'Account services are unavailable. Try again later.',
    };
    throw new AccountRequestError(
      response.status,
      errors[response.status] ?? 'The request could not be completed.',
    );
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
class AccountRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
const enc = encodeURIComponent;
export const connectedRepository: ConnectedRepository = {
  async account() {
    try {
      return await request<AccountSnapshot>('me');
    } catch (e) {
      if (e instanceof AccountRequestError && e.status === 401) return null;
      throw e;
    }
  },
  createOrganization: (input) => request<AccountContext>('tenants', 'POST', input),
  createWorkspace: (tenant, input) =>
    request<AccountWorkspace>('tenants/' + enc(tenant) + '/workspaces', 'POST', input),
  workspace: (tenant, workspace) =>
    request<AccountWorkspace>('tenants/' + enc(tenant) + '/workspaces/' + enc(workspace)),
  renameTenant: (tenant, name) => request<void>('tenants/' + enc(tenant), 'PATCH', { name }),
  renameWorkspace: (tenant, workspace, name) =>
    request<void>('tenants/' + enc(tenant) + '/workspaces/' + enc(workspace), 'PATCH', { name }),
  invitations: (tenant) =>
    request<ReadonlyArray<AccountInvitationSummary>>('tenants/' + enc(tenant) + '/invitations'),
  removeMember: (tenant, id) =>
    request<void>('tenants/' + enc(tenant) + '/members/' + enc(id), 'DELETE'),
  revokeWorkspace: (tenant, workspace, identity) =>
    request<void>(
      'tenants/' + enc(tenant) + '/workspaces/' + enc(workspace) + '/members/' + enc(identity),
      'DELETE',
    ),
  complete: (input) => request<AccountContext>('onboarding/complete', 'POST', input),
  logout: () => request<void>('auth/logout', 'POST'),
  sessions: () => request<ReadonlyArray<AccountSession>>('sessions'),
  revokeSession: (id) => request<void>('sessions/' + enc(id), 'DELETE'),
  members: (tenant) =>
    request<ReadonlyArray<AccountMembership>>('tenants/' + enc(tenant) + '/members'),
  invite: (tenant, email, role) =>
    request<AccountInvitation>('tenants/' + enc(tenant) + '/invitations', 'POST', { email, role }),
  async accept(code) {
    await request('invitations/accept', 'POST', { code });
  },
  revokeInvitation: (tenant, id) =>
    request<void>('tenants/' + enc(tenant) + '/invitations/' + enc(id), 'DELETE'),
  changeRole: (tenant, id, role) =>
    request<void>('tenants/' + enc(tenant) + '/members/' + enc(id), 'PATCH', { role }),
  grant: (tenant, workspace, identity) =>
    request<void>(
      'tenants/' + enc(tenant) + '/workspaces/' + enc(workspace) + '/members/' + enc(identity),
      'POST',
    ),
};
