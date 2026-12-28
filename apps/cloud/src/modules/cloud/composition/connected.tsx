'use client';
import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { useConnectedAccount } from '@neumae/account/tenancy';
import { createConnectedCloudRepository } from '../infrastructure/connected-cloud-api';
import { ConnectedProjectDirectory } from '../features/connected-projects';

export function ConnectedCloudProjects() {
  const connected = useConnectedAccount();
  const path = usePathname();
  const account = connected?.state.account;
  const workspace = account?.workspaces.find(
    (w) => w.id === path.split('/')[2] && w.product === 'cloud',
  );
  const tenant = account?.tenants.find((t) => t.id === workspace?.tenant_id);
  const identityId = account?.identity.id;
  const workspaceId = workspace?.id;
  const tenantId = tenant?.id;
  const repository = useMemo(
    () =>
      identityId && workspaceId && tenantId
        ? createConnectedCloudRepository({ identityId, workspaceId, tenantId })
        : null,
    [identityId, workspaceId, tenantId],
  );
  if (!repository || !tenant || !workspace || !identityId) return null;
  return (
    <ConnectedProjectDirectory
      key={JSON.stringify([identityId, tenant.id, workspace.id, tenant.role])}
      repository={repository}
      canWrite={['owner', 'administrator', 'developer'].includes(tenant.role)}
    />
  );
}
