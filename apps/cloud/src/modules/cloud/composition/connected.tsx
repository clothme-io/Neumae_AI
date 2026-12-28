'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useConnectedAccount } from '@neumae/account/tenancy';
import { createConnectedCloudRepository } from '../infrastructure/connected-cloud-api';
import type { ConnectedCloudScope } from '../application/connected-cloud-repository';
import { ConnectedProjectDirectory } from '../features/connected-projects';

export function ConnectedCloudProjects() {
  const connected = useConnectedAccount();
  const path = usePathname();
  const account = connected?.state.account;
  const workspace = account?.workspaces.find(
    (w) => w.id === path.split('/')[2] && w.product === 'cloud',
  );
  const tenant = account?.tenants.find((t) => t.id === workspace?.tenant_id);
  if (!tenant || !workspace || !account) return null;
  const scope = { identityId: account.identity.id, workspaceId: workspace.id, tenantId: tenant.id };
  return (
    <ScopedCloudProjects
      key={JSON.stringify([scope.identityId, scope.tenantId, scope.workspaceId, tenant.role])}
      scope={scope}
      canWrite={['owner', 'administrator', 'developer'].includes(tenant.role)}
    />
  );
}

function ScopedCloudProjects({
  scope,
  canWrite,
}: {
  scope: ConnectedCloudScope;
  canWrite: boolean;
}) {
  // The parent remounts this boundary on every identity/workspace/role change.
  const [repository] = useState(() => createConnectedCloudRepository(scope));
  return <ConnectedProjectDirectory repository={repository} canWrite={canWrite} />;
}
