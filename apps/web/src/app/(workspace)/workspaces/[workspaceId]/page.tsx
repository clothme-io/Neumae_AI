import { WorkspaceDetail } from '@/modules/tenancy';
export default async function Page({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <WorkspaceDetail workspaceId={workspaceId} section="overview" />;
}
