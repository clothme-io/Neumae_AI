import { ConnectedWorkspace } from '@neumae/account/chrome';
import { ConnectedCloudProjects } from '@/modules/cloud/client';
import { CloudProjectPreview } from '@/modules/cloud';
import { WorkspaceEntry } from '@/components/workspace-entry';
export default function Layout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected')
    return <ConnectedWorkspace cloudWorkspace={<ConnectedCloudProjects />} />;
  return (
    <WorkspaceEntry>
      <CloudProjectPreview>{children}</CloudProjectPreview>
    </WorkspaceEntry>
  );
}
