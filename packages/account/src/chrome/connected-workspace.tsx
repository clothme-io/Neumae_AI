'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Layers, Plus, Settings, ShieldCheck, Box, UsersRound } from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { Alert, Button, Card, TextField, Select, Field, buttonClass } from '@neumae/ui';
import type {
  AccountWorkspace,
  AccountTenant,
  AccountSession,
  AccountMembership,
  AccountInvitationSummary,
} from '@neumae/contracts';
import {
  useConnectedAccount,
  roleLabels,
  CreateOrganizationForm,
  TenantManagement,
  WorkspaceManagement,
  VerifiedWorkspace,
} from '../modules/tenancy';
import { FocusedShell } from './focused-shell';
import { WorkspaceFrame } from './workspace-frame';

const allowed = [
  'member',
  'viewer',
  'developer',
  'researcher',
  'data-steward',
  'billing-administrator',
] as const;
function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : 'The operation could not be completed.';
}
export function ConnectedWorkspace({
  foundationProgramme,
  foundationModels,
  cloudWorkspace,
}: {
  foundationProgramme?: ReactNode;
  foundationModels?: ReactNode;
  cloudWorkspace?: ReactNode;
}) {
  const connected = useConnectedAccount();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (connected?.enabled && connected.state.status === 'signed-out') router.replace('/sign-in');
  }, [connected?.enabled, connected?.state.status, router]);
  if (!connected || !connected.enabled) return null;
  if (connected.state.status === 'error')
    return (
      <FocusedShell connected>
        <Alert title="Account service unavailable">
          <Button onClick={() => void connected.refresh()}>Try again</Button>
        </Alert>
      </FocusedShell>
    );
  if (connected.state.status !== 'ready')
    return (
      <FocusedShell connected>
        <p role="status">Opening your account…</p>
      </FocusedShell>
    );
  const account = connected.state.account;
  const surface = account.tenants.some((t) => t.kind === 'community') ? 'foundation' : 'cloud';
  const requested = path.match(/^\/workspaces\/([^/]+)(?:\/.*)?$/)?.[1];
  const selected = requested ? account.workspaces.find((w) => w.id === requested) : undefined;
  const selectedTenant = selected
    ? account.tenants.find((t) => t.id === selected.tenant_id)
    : undefined;
  const product = selected?.product;
  const programmeRoute =
    foundationProgramme && /^\/labs\/(contributors|review\/contributors)(\/|$)/.test(path);
  const modelRoute =
    foundationModels && /^\/labs\/(models|releases|review\/releases)(\/|$)/.test(path);
  const title = modelRoute
    ? 'Model registry'
    : programmeRoute
      ? 'Contributor programme'
      : path.startsWith('/account')
        ? 'Account settings'
        : (selected?.name ?? 'Workspaces');
  return (
    <WorkspaceFrame
      currentLabel={title}
      groups={[
        {
          label: 'Workspace',
          items: [
            { href: '/workspaces', label: 'All workspaces', Icon: Layers },
            ...(foundationModels
              ? [{ href: '/labs/models', label: 'Model registry', Icon: Box }]
              : []),
            ...(foundationProgramme
              ? [
                  {
                    href: '/labs/contributors',
                    label: 'Contributor programme',
                    Icon: UsersRound,
                  },
                ]
              : []),
            ...(selected
              ? [
                  {
                    href: '/workspaces/' + selected.id,
                    label: selected.name,
                    Icon: Box,
                  },
                  ...(selectedTenant && ['owner', 'administrator'].includes(selectedTenant.role)
                    ? [
                        {
                          href: '/workspaces/' + selected.id + '/members',
                          label: 'Team and access',
                          Icon: UsersRound,
                        },
                      ]
                    : []),
                ]
              : []),
            { href: '/onboarding', label: 'Add experience', Icon: Plus },
          ],
        },
        {
          label: 'Account',
          items: [
            {
              href: '/account/profile',
              label: 'Account settings',
              Icon: Settings,
            },
            { href: '/account/sessions', label: 'Sessions', Icon: ShieldCheck },
          ],
        },
      ]}
    >
      {modelRoute ? (
        foundationModels
      ) : programmeRoute ? (
        foundationProgramme
      ) : path.startsWith('/account') ? (
        <AccountSettings key={path} />
      ) : requested ? (
        selected && selectedTenant ? (
          <VerifiedWorkspace
            key={selected.id}
            tenantId={selectedTenant.id}
            workspaceId={selected.id}
          >
            <section className="page-stack">
              <div>
                <p className="muted-copy">{productName(product!)}</p>
                <h1>{selected.name}</h1>
                <p>
                  {selectedTenant.name} · {roleLabels[selectedTenant.role]}
                </p>
              </div>
              {path.endsWith('/members') ? (
                <WorkspaceAccess key={selected.id} tenant={selectedTenant} workspace={selected} />
              ) : product === 'cloud' && cloudWorkspace ? (
                cloudWorkspace
              ) : (
                <Card>
                  <h2>
                    {product === 'personal'
                      ? 'Personal intelligence'
                      : product === 'labs'
                        ? 'Research workspace'
                        : product === 'enterprise'
                          ? 'Institutional intelligence'
                          : 'Projects and services'}
                  </h2>
                  <p>
                    Your verified workspace is ready. Model, research and deployment operations will
                    be connected in their respective backend milestones.
                  </p>
                  {product === 'labs' && (
                    <Link className="text-link" href="/project">
                      Explore the public intelligence project
                    </Link>
                  )}
                  {['owner', 'administrator'].includes(selectedTenant.role) && (
                    <p>
                      <Link className="text-link" href={'/workspaces/' + selected.id + '/members'}>
                        Manage workspace access
                      </Link>
                    </p>
                  )}
                </Card>
              )}
              {!path.endsWith('/members') && (
                <WorkspaceManagement
                  key={selected.id}
                  workspace={selected}
                  tenant={selectedTenant}
                />
              )}
            </section>
          </VerifiedWorkspace>
        ) : (
          <Alert title="Workspace unavailable">
            You do not have access to this workspace.{' '}
            <Link href="/workspaces">Return to workspaces</Link>.
          </Alert>
        )
      ) : (
        <section className="page-stack">
          <div>
            <h1>Your workspaces</h1>
            <p>Welcome, {account.identity.display_name}.</p>
          </div>
          {account.workspaces.length === 0 && (
            <Card>
              <h2>Choose how you want to use {brand.name}</h2>
              <p>Create your first workspace or join an organization that has invited you.</p>
              <Link className={buttonClass()} href="/onboarding">
                Get started
              </Link>{' '}
              <Link className={buttonClass('secondary')} href="/accept-invitation">
                Join a workspace
              </Link>
            </Card>
          )}
          <CreateOrganizationForm />
          {account.tenants.map((tenant) => (
            <section key={tenant.id} className="page-stack">
              <h2>{tenant.name}</h2>
              <p className="muted-copy">
                {tenant.kind} · {roleLabels[tenant.role]}
              </p>
              {account.workspaces
                .filter((w) => w.tenant_id === tenant.id)
                .map((w) => (
                  <Card key={w.id}>
                    <h3>
                      <Link href={'/workspaces/' + w.id}>{w.name}</Link>
                    </h3>
                    <p>{productName(w.product)}</p>
                  </Card>
                ))}
              {account.workspaces.every((w) => w.tenant_id !== tenant.id) && (
                <p>
                  {['owner', 'administrator'].includes(tenant.role)
                    ? 'No workspaces yet.'
                    : 'You have membership but no workspace grant yet.'}
                </p>
              )}
              <TenantManagement tenant={tenant} surface={surface} />
            </section>
          ))}
          {account.workspaces.length > 0 && (
            <div>
              <Link className={buttonClass()} href="/onboarding">
                Add experience
              </Link>{' '}
              <Link className={buttonClass('secondary')} href="/accept-invitation">
                Join a workspace
              </Link>
            </div>
          )}
        </section>
      )}
    </WorkspaceFrame>
  );
}

function AccountSettings() {
  const connected = useConnectedAccount()!;
  const account = connected.state.account;
  const [sessions, setSessions] = useState<ReadonlyArray<AccountSession>>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let active = true;
    void connected.repository
      .sessions()
      .then((rows) => {
        if (active) setSessions(rows);
      })
      .catch(() => {
        if (active) setError('Unable to load sessions.');
      });
    return () => {
      active = false;
    };
  }, [connected.repository]);
  if (!account) return null;
  async function signout() {
    setBusy(true);
    setError('');
    try {
      await connected.repository.logout();
      connected.clear();
      router.replace('/sign-in');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function revoke(id: string, current: boolean) {
    setBusy(true);
    setError('');
    try {
      await connected.repository.revokeSession(id);
      if (current) {
        connected.clear();
        router.replace('/sign-in');
      } else {
        setSessions(await connected.repository.sessions());
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-stack">
      <h1>Account settings</h1>
      <Card>
        <h2>{account.identity.display_name}</h2>
        <p>{account.identity.email}</p>
        <Button variant="secondary" disabled={busy} onClick={() => void signout()}>
          Log out
        </Button>
      </Card>
      <Card>
        <h2>Active sessions</h2>
        {sessions.length === 0 && <p>No active sessions displayed.</p>}
        {sessions.map((session) => (
          <div key={session.id}>
            <p>
              {session.current ? 'Current session' : 'Other session'} · expires {session.expires_at}
            </p>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void revoke(session.id, session.current)}
            >
              Revoke session
            </Button>
          </div>
        ))}
      </Card>
      {error && <Alert tone="danger" title={error} announce />}
    </section>
  );
}

function WorkspaceAccess({
  tenant,
  workspace,
}: {
  tenant: AccountTenant;
  workspace: AccountWorkspace;
}) {
  const connected = useConnectedAccount()!;
  const [members, setMembers] = useState<ReadonlyArray<AccountMembership>>([]);
  const [invitations, setInvitations] = useState<ReadonlyArray<AccountInvitationSummary>>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('member');
  const [created, setCreated] = useState<{ id: string; code: string } | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const manager = ['owner', 'administrator'].includes(tenant.role);
  const shared = ['organization', 'institution'].includes(tenant.kind);
  useEffect(() => {
    let active = true;
    if (manager && shared)
      void Promise.all([
        connected.repository.members(tenant.id),
        connected.repository.invitations(tenant.id),
      ])
        .then(([rows, invites]) => {
          if (active) {
            setMembers(rows);
            setInvitations(invites);
          }
        })
        .catch((e) => {
          if (active) setError(errorMessage(e));
        });
    return () => {
      active = false;
    };
  }, [connected.repository, tenant.id, manager, shared]);
  async function action(fn: () => Promise<void>, success: string) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await fn();
      setMessage(success);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (!manager || !shared)
    return (
      <Alert title="Workspace access">
        Personal and individual research workspaces cannot be shared by invitation.
      </Alert>
    );
  return (
    <div className="page-stack">
      <Card>
        <h2>Invite a member</h2>
        <p>
          Invitations are bound to the recipient’s verified email. Share the single-use code
          privately; email delivery is not yet connected.
        </p>
        <form
          className="onboard-form"
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              setCreated(await connected.repository.invite(tenant.id, email, role));
              setEmail('');
              setInvitations(await connected.repository.invitations(tenant.id));
            }, 'Invitation created.');
          }}
        >
          <TextField
            id="invite-email"
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Field id="invite-role" label="Role">
            <Select id="invite-role" value={role} onChange={(e) => setRole(e.target.value)}>
              {allowed.map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r]}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" disabled={busy}>
            Create invitation
          </Button>
        </form>
        {created && (
          <div>
            <p>Invitation code (expires in 48 hours)</p>
            <TextField id="created-code" label="Copy this code" value={created.code} readOnly />
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  await connected.repository.revokeInvitation(tenant.id, created.id);
                  setCreated(null);
                  setInvitations(await connected.repository.invitations(tenant.id));
                }, 'Invitation revoked.')
              }
            >
              Revoke invitation
            </Button>
          </div>
        )}
      </Card>
      <Card>
        <h2>Pending invitations</h2>
        {invitations.length === 0 && <p>No active invitations.</p>}
        {invitations.map((invite) => (
          <div key={invite.id} className="page-stack">
            <p>
              {invite.email} · {invite.role}
            </p>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  await connected.repository.revokeInvitation(tenant.id, invite.id);
                  if (created?.id === invite.id) setCreated(null);
                  setInvitations(await connected.repository.invitations(tenant.id));
                }, 'Invitation revoked.')
              }
            >
              Revoke
            </Button>
          </div>
        ))}
      </Card>
      <Card>
        <h2>Members</h2>
        <p>Organization membership does not grant access to private workspaces automatically.</p>
        {members.map((member) => (
          <div key={member.id} className="page-stack">
            <p>
              {roleLabels[member.role as keyof typeof roleLabels] ?? member.role} ·{' '}
              {member.identity_id}
            </p>
            {!['owner', 'administrator'].includes(member.role) && (
              <>
                <Field label="Member role" id={'role-' + member.id}>
                  <Select
                    id={'role-' + member.id}
                    disabled={busy}
                    value={member.role}
                    onChange={(e) => {
                      const next = e.target.value;
                      void action(async () => {
                        await connected.repository.changeRole(tenant.id, member.id, next);
                        setMembers(await connected.repository.members(tenant.id));
                      }, 'Role updated.');
                    }}
                  >
                    {allowed.map((r) => (
                      <option key={r} value={r}>
                        {roleLabels[r]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void action(
                      () => connected.repository.grant(tenant.id, workspace.id, member.identity_id),
                      'Workspace access granted.',
                    )
                  }
                >
                  Grant workspace access
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Revoke access to this workspace?'))
                      void action(
                        () =>
                          connected.repository.revokeWorkspace(
                            tenant.id,
                            workspace.id,
                            member.identity_id,
                          ),
                        'Workspace access revoked.',
                      );
                  }}
                >
                  Revoke workspace access
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        'Remove this member and revoke all their access to this organization?',
                      )
                    )
                      void action(async () => {
                        await connected.repository.removeMember(tenant.id, member.id);
                        setMembers(await connected.repository.members(tenant.id));
                        setInvitations(await connected.repository.invitations(tenant.id));
                      }, 'Member removed.');
                  }}
                >
                  Remove member
                </Button>
              </>
            )}
          </div>
        ))}
      </Card>
      {message && <Alert title={message} />}
      {error && <Alert tone="danger" title={error} announce />}
    </div>
  );
}
