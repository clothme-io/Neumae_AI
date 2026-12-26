'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type {
  AccountTenant,
  AccountWorkspace,
  AccountCreateOrganization,
  AccountCreateWorkspace,
} from '@neumae/contracts';
import { productName } from '@neumae/brand';
import { Alert, Button, Card, Field, Select, TextField } from '@neumae/ui';
import { useConnectedAccount } from './connected-context';

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'The operation could not be completed.';
type Surface = 'foundation' | 'cloud';
function isManager(tenant: AccountTenant) {
  return tenant.role === 'owner' || tenant.role === 'administrator';
}
// The UI limits choices for convenience; Rust authorizes every candidate.
function products(surface: Surface, tenant: AccountTenant): AccountCreateWorkspace['product'][] {
  if (surface === 'foundation') return ['labs'];
  if (tenant.kind === 'personal') return ['personal', 'cloud'];
  if (tenant.kind === 'institution') return ['enterprise', 'cloud'];
  return ['cloud'];
}
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  async function run(fn: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}
export function CreateOrganizationForm() {
  const connected = useConnectedAccount()!;
  const router = useRouter();
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [kind, setKind] = useState<AccountCreateOrganization['kind']>('organization');
  const pending = useRef<AccountCreateOrganization | null>(null);
  const { busy, error, run } = useAction();
  return (
    <Card>
      <details>
        <summary>Create an organization</summary>
        <form
          className="onboard-form"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              if (
                !pending.current ||
                pending.current.name !== name ||
                pending.current.kind !== kind ||
                pending.current.workspace_name !== workspaceName
              ) {
                pending.current = {
                  id: crypto.randomUUID(),
                  workspace_id: crypto.randomUUID(),
                  name,
                  kind,
                  workspace_name: workspaceName,
                };
              }
              const created = await connected.repository.createOrganization(pending.current);
              pending.current = null;
              setName('');
              setWorkspaceName('');
              await connected.refresh();
              router.push('/workspaces/' + created.workspace_id);
            });
          }}
        >
          <TextField
            id="new-organization-name"
            label="Organization name"
            required
            minLength={2}
            maxLength={64}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Field id="new-organization-kind" label="Organization type">
            <Select
              id="new-organization-kind"
              value={kind}
              onChange={(e) =>
                setKind(e.target.value === 'institution' ? 'institution' : 'organization')
              }
            >
              <option value="organization">Team or business</option>
              <option value="institution">Institution</option>
            </Select>
          </Field>
          <TextField
            id="new-organization-workspace"
            label="First workspace name"
            required
            minLength={2}
            maxLength={64}
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
          />
          <Button type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create organization'}
          </Button>
          {error && <Alert tone="danger" title={error} announce />}
        </form>
      </details>
    </Card>
  );
}
export function TenantManagement({ tenant, surface }: { tenant: AccountTenant; surface: Surface }) {
  const connected = useConnectedAccount()!;
  const router = useRouter();
  const [name, setName] = useState('');
  const [product, setProduct] = useState<AccountCreateWorkspace['product']>(
    products(surface, tenant)[0]!,
  );
  const [tenantName, setTenantName] = useState(tenant.name);
  const [message, setMessage] = useState('');
  const pending = useRef<AccountCreateWorkspace | null>(null);
  const { busy, error, run } = useAction();
  if (!isManager(tenant)) return null;
  return (
    <Card>
      <details>
        <summary>Manage {tenant.name}</summary>
        <form
          className="onboard-form"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await connected.repository.renameTenant(tenant.id, tenantName);
              await connected.refresh();
              setMessage('Name updated.');
            });
          }}
        >
          <TextField
            id={'tenant-name-' + tenant.id}
            label="Tenant name"
            required
            minLength={2}
            maxLength={64}
            value={tenantName}
            onChange={(e) => setTenantName(e.target.value)}
          />
          <Button type="submit" disabled={busy} variant="secondary">
            Save name
          </Button>
        </form>
        <form
          className="onboard-form"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              if (
                !pending.current ||
                pending.current.name !== name ||
                pending.current.product !== product
              ) {
                pending.current = { id: crypto.randomUUID(), name, product };
              }
              const created = await connected.repository.createWorkspace(
                tenant.id,
                pending.current,
              );
              pending.current = null;
              setName('');
              await connected.refresh();
              router.push('/workspaces/' + created.id);
            });
          }}
        >
          <TextField
            id={'workspace-name-' + tenant.id}
            label="New workspace name"
            required
            minLength={2}
            maxLength={64}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Field id={'workspace-product-' + tenant.id} label="Experience">
            <Select
              id={'workspace-product-' + tenant.id}
              value={product}
              onChange={(e) => {
                const next = products(surface, tenant).find((p) => p === e.target.value);
                if (next) setProduct(next);
              }}
            >
              {products(surface, tenant).map((value) => (
                <option key={value} value={value}>
                  {productName(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" disabled={busy}>
            Create workspace
          </Button>
        </form>
        {message && <Alert title={message} />}
        {error && <Alert tone="danger" title={error} announce />}
      </details>
    </Card>
  );
}
export function WorkspaceManagement({
  workspace,
  tenant,
}: {
  workspace: AccountWorkspace;
  tenant: AccountTenant;
}) {
  const connected = useConnectedAccount()!;
  const [name, setName] = useState(workspace.name);
  const [message, setMessage] = useState('');
  const { busy, error, run } = useAction();
  if (!isManager(tenant)) return null;
  return (
    <Card>
      <h2>Workspace settings</h2>
      <form
        className="onboard-form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await connected.repository.renameWorkspace(tenant.id, workspace.id, name);
            await connected.refresh();
            setMessage('Workspace name updated.');
          });
        }}
      >
        <TextField
          id="rename-workspace"
          label="Workspace name"
          required
          minLength={2}
          maxLength={64}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={busy}>
          Save name
        </Button>
      </form>
      {message && <Alert title={message} />}
      {error && <Alert tone="danger" title={error} announce />}
    </Card>
  );
}
// Mount with the workspace ID as a key. Recheck the selected tenant/workspace on
// navigation, ignoring results after navigation or sign-out unmounts the gate.
export function VerifiedWorkspace({
  tenantId,
  workspaceId,
  children,
}: {
  tenantId: string;
  workspaceId: string;
  children: ReactNode;
}) {
  const connected = useConnectedAccount()!;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void connected.repository
      .workspace(tenantId, workspaceId)
      .then(() => {
        if (active) setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [connected.repository, tenantId, workspaceId, attempt]);
  if (status === 'loading') return <p role="status">Checking workspace access…</p>;
  if (status === 'error')
    return (
      <Alert title="Workspace unavailable">
        <Button
          onClick={() => {
            setStatus('loading');
            setAttempt((value) => value + 1);
          }}
        >
          Retry access check
        </Button>
      </Alert>
    );
  return <>{children}</>;
}
