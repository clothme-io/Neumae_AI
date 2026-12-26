'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  UserRound,
  FlaskConical,
  ShieldCheck,
  Users,
  Mail,
  Settings,
  Lock,
  Box,
  CheckCircle2,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Field,
  Select,
  TextField,
  Dialog,
  DialogContent,
  DialogTrigger,
  EmptyState,
  buttonClass,
} from '@neumae/ui';
import { productName } from '@neumae/brand';
import type { AssignableRole, PreviewCommand, WorkspaceScope } from '@neumae/contracts';
import { usePreview } from './preview-context';
import { productHome } from '../domain/experience';
import {
  scopedView,
  roleLabels,
  canManage,
  assignableRoles,
  isAssignableRole,
  scopeKey,
  workspaceSections,
  type WorkspaceSection,
} from '../domain/workspace';
type View = NonNullable<ReturnType<typeof scopedView>>;
const sectionTitles = {
  overview: 'Overview',
  settings: 'Settings',
  members: 'Members',
  permissions: 'Permissions',
  invitations: 'Invitations',
};
const sectionIcons = {
  overview: Box,
  settings: Settings,
  members: Users,
  permissions: ShieldCheck,
  invitations: Mail,
};
export function WorkspaceDetail({
  workspaceId,
  section,
}: {
  workspaceId: string;
  section: WorkspaceSection;
}) {
  const { state } = usePreview();
  const view = scopedView(state, workspaceId);
  if (!view || !state.active)
    return (
      <EmptyState
        title="Workspace unavailable"
        description="This workspace is not selected or is not available to your account. Select a workspace from the directory."
        icon={<Lock size={25} />}
        action={
          <Link className={buttonClass()} href="/workspaces">
            Back to workspaces
          </Link>
        }
      />
    );
  return (
    <ScopedDetail
      key={scopeKey(state.active) + ':' + section}
      view={view}
      scope={state.active}
      section={section}
    />
  );
}
function ScopedDetail({
  view,
  scope,
  section,
}: {
  view: View;
  scope: WorkspaceScope;
  section: WorkspaceSection;
}) {
  const { dispatch } = usePreview();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [name, setName] = useState(view.workspace.name);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AssignableRole>('member');
  const [inviteOpen, setInviteOpen] = useState(false);
  const manage = canManage(view.membership.role);
  const collaboration = view.tenant.kind !== 'personal';
  const root = '/workspaces/' + view.workspace.id;
  function run(command: PreviewCommand) {
    const result = dispatch(command);
    setMessage({ ok: result.ok, text: result.ok ? result.message : result.error });
    return result.ok;
  }
  const Icon =
    view.tenant.kind === 'personal'
      ? UserRound
      : view.tenant.kind === 'community'
        ? FlaskConical
        : Building2;
  return (
    <div className="page-stack">
      <div className="detail-workspace-heading">
        <span className="intro-icon">
          <Icon size={25} />
        </span>
        <div>
          <h1>{view.workspace.name}</h1>
          <p className="lead">
            {productName(view.workspace.product)} · {view.tenant.kind} tenant
          </p>
        </div>
        <Badge>{roleLabels[view.membership.role]}</Badge>
      </div>
      <nav className="workspace-tabs" aria-label="Workspace settings">
        {workspaceSections.map((key) => {
          const TabIcon = sectionIcons[key];
          return (
            <Link
              key={key}
              href={root + (key === 'overview' ? '' : '/' + key)}
              aria-current={section === key ? 'page' : undefined}
              className={section === key ? 'workspace-tab active' : 'workspace-tab'}
            >
              <TabIcon size={16} />
              {sectionTitles[key]}
            </Link>
          );
        })}
      </nav>
      {message && <Alert title={message.text} tone={message.ok ? 'success' : 'danger'} announce />}
      {section === 'overview' && (
        <>
          <div className="workspace-stats">
            <Card>
              <span>Workspace access</span>
              <strong>{roleLabels[view.membership.role]}</strong>
              <small>Tenant membership</small>
            </Card>
            <Card>
              <span>Members</span>
              <strong>{view.members.length}</strong>
              <small>In this tenant</small>
            </Card>
            <Card>
              <span>Pending invitations</span>
              <strong>{view.invitations.filter((i) => i.state === 'pending').length}</strong>
              <small>Local preview only</small>
            </Card>
          </div>
          <Card className="workspace-next">
            <span className="intro-icon">
              <CheckCircle2 size={24} />
            </span>
            <div>
              <h2>{productName(view.workspace.product)} workspace</h2>
              <p className="lead">
                {view.workspace.product === 'labs'
                  ? 'Explore models, research projects, datasets and improvement proposals. Contributor access is reviewed separately.'
                  : view.workspace.product === 'cloud'
                    ? 'View your Cloud workspace and team. Project deployment and infrastructure services are not connected.'
                    : view.workspace.product === 'personal'
                      ? 'Explore the assistant and available personal profiles. Live models, memory and family safeguards are not connected.'
                      : 'View your institutional workspace and team. Private Living Models and knowledge services are not connected.'}
              </p>
            </div>
            <Link className={buttonClass('secondary')} href={productHome(view.workspace.product)}>
              Open {productName(view.workspace.product)} <ArrowRight size={16} />
            </Link>
          </Card>
          <Card className="workspace-next">
            <span className="intro-icon">
              <ShieldCheck size={24} />
            </span>
            <div>
              <h2>Independent tenant context</h2>
              <p className="lead">
                This workspace currently uses a scoped fictional membership. Other tenants’ members
                and invitations are not displayed here.
              </p>
            </div>
            <Link className={buttonClass('secondary')} href={root + '/permissions'}>
              View permissions
            </Link>
          </Card>
        </>
      )}
      {section === 'settings' && (
        <Card className="settings-card">
          <h2>Workspace settings</h2>
          <p className="lead">Rename this workspace without changing tenant ownership.</p>
          {!manage && (
            <Alert title="Read-only access" tone="warning">
              Your preview role cannot modify workspace settings.
            </Alert>
          )}
          <form
            className="auth-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              run({ type: 'rename', scope, name });
            }}
          >
            <TextField
              id="rename-workspace"
              label="Workspace name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!manage}
              required
              maxLength={64}
            />
            <dl className="review-list compact-review">
              <div>
                <dt>Tenant</dt>
                <dd>{view.tenant.name}</dd>
              </div>
              <div>
                <dt>Product</dt>
                <dd>{productName(view.workspace.product)}</dd>
              </div>
              <div>
                <dt>Ownership</dt>
                <dd>{view.tenant.kind}</dd>
              </div>
            </dl>
            <Button type="submit" disabled={!manage || name.trim() === view.workspace.name}>
              Save changes
            </Button>
          </form>
        </Card>
      )}
      {section === 'members' && (
        <Card className="settings-card">
          <div className="section-heading">
            <h2>Members</h2>
            <Badge>{view.members.length} members</Badge>
          </div>
          <p className="lead">
            Membership roles apply to this tenant, not to the person’s global identity.
          </p>
          {(!manage || !collaboration) && (
            <Alert tone="info" title="Membership changes unavailable">
              {!collaboration
                ? 'Personal tenants remain independent. Family profiles are managed separately from membership roles.'
                : 'Only owners and administrators can change membership roles.'}
            </Alert>
          )}
          <DataTable
            caption="Tenant members"
            rows={view.members}
            getRowKey={(r) => r.membership.id}
            columns={[
              {
                id: 'person',
                header: 'Member',
                cell: (r) => (
                  <div className="table-person">
                    <strong>{r.person?.displayName ?? 'Unknown account'}</strong>
                    <small>
                      {r.person?.email}
                      {r.membership.identityId === scope.identityId ? ' · You' : ''}
                    </small>
                  </div>
                ),
              },
              {
                id: 'role',
                header: 'Role',
                cell: (r) =>
                  manage &&
                  collaboration &&
                  r.membership.role !== 'owner' &&
                  r.membership.identityId !== scope.identityId ? (
                    <Select
                      aria-label={'Role for ' + r.person?.displayName}
                      value={r.membership.role}
                      onChange={(e) => {
                        if (isAssignableRole(e.target.value))
                          run({
                            type: 'change-role',
                            scope,
                            membershipId: r.membership.id,
                            role: e.target.value,
                          });
                      }}
                    >
                      {assignableRoles.map((value) => (
                        <option key={value} value={value}>
                          {roleLabels[value]}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Badge>{roleLabels[r.membership.role]}</Badge>
                  ),
              },
            ]}
          />
        </Card>
      )}
      {section === 'permissions' && (
        <Card className="settings-card">
          <h2>Current role permissions</h2>
          <p className="lead">
            Your selected tenant role: <strong>{roleLabels[view.membership.role]}</strong>.
          </p>
          <dl className="permission-list">
            {[
              { label: 'View current workspace', allowed: true },
              { label: 'View tenant memberships', allowed: true },
              { label: 'Rename workspace', allowed: manage },
              { label: 'Change assignable member roles', allowed: manage && collaboration },
              {
                label: 'Create and revoke organization invitations',
                allowed: manage && collaboration,
              },
              { label: 'Transfer ownership', allowed: false },
            ].map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>
                  <Badge tone={item.allowed ? 'success' : 'neutral'}>
                    {item.allowed ? 'Available in preview' : 'Unavailable'}
                  </Badge>
                </dd>
              </div>
            ))}
          </dl>
          <Alert title="Permissions are illustrative" icon={<ShieldCheck size={18} />}>
            The Rust API must independently verify permissions. Product-specific capabilities and
            resource-level access policies will be implemented separately.
          </Alert>
        </Card>
      )}
      {section === 'invitations' && (
        <Card className="settings-card">
          <div className="section-heading">
            <h2>Invitations</h2>
            <Dialog
              open={inviteOpen}
              onOpenChange={(v) => {
                setInviteOpen(v);
                if (v) {
                  setEmail('');
                  setRole('member');
                  setMessage(null);
                }
              }}
            >
              <DialogTrigger asChild>
                <Button disabled={!manage || !collaboration}>
                  <Mail size={16} /> Invite member
                </Button>
              </DialogTrigger>
              <DialogContent
                title="Draft invitation"
                description="Only fictional @example.test addresses are accepted. No message is sent."
              >
                <form
                  className="auth-form"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (run({ type: 'invite', scope, email, role, id: crypto.randomUUID() }))
                      setInviteOpen(false);
                  }}
                >
                  <TextField
                    id="invite-email"
                    type="email"
                    label="Demo email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="new-member@example.test"
                    error={message && !message.ok ? message.text : undefined}
                    required
                  />
                  <Field id="invite-role" label="Role">
                    <Select
                      id="invite-role"
                      value={role}
                      onChange={(e) => {
                        if (isAssignableRole(e.target.value)) setRole(e.target.value);
                      }}
                    >
                      {assignableRoles.map((value) => (
                        <option value={value} key={value}>
                          {roleLabels[value]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button type="submit">Create draft invitation</Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
          {(!manage || !collaboration) && (
            <Alert tone="info" title="Invitations are unavailable for this role or tenant." />
          )}
          <DataTable
            caption="Tenant invitations"
            rows={view.invitations}
            getRowKey={(r) => r.id}
            empty="No invitations in this tenant"
            columns={[
              { id: 'email', header: 'Email', cell: (r) => r.email },
              { id: 'role', header: 'Role', cell: (r) => roleLabels[r.role] },
              {
                id: 'status',
                header: 'Status',
                cell: (r) => (
                  <Badge tone={r.state === 'pending' ? 'warning' : 'neutral'}>
                    {r.state === 'pending' ? 'Pending' : 'Revoked'}
                  </Badge>
                ),
              },
              {
                id: 'action',
                header: 'Action',
                cell: (r) =>
                  r.state === 'pending' && manage && collaboration ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => run({ type: 'revoke', scope, invitationId: r.id })}
                    >
                      Revoke
                    </Button>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
        </Card>
      )}
      <p className="muted-copy">
        Synthetic UI preview · No real organization, permissions, data or emails.
      </p>
    </div>
  );
}
