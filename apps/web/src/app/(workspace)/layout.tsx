import { WorkspaceEntry } from '@/components/workspace-entry';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <WorkspaceEntry>{children}</WorkspaceEntry>;
}
