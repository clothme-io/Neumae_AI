import { ConnectedWorkspace } from '@neumae/account/chrome';
import { ConnectedContributorProgramme } from '@/modules/labs/client';
import { WorkspaceEntry } from '@/components/workspace-entry';
export default function Layout({ children }: { children: React.ReactNode }) {
  if (process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected')
    return <ConnectedWorkspace foundationProgramme={<ConnectedContributorProgramme />} />;
  return <WorkspaceEntry>{children}</WorkspaceEntry>;
}
