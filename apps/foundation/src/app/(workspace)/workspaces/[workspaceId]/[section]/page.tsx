import { notFound } from 'next/navigation';
import { WorkspaceDetail, workspaceSections, type WorkspaceSection } from '@neumae/account/tenancy';
export default async function Page({
  params,
}: {
  params: Promise<{ workspaceId: string; section: string }>;
}) {
  const { workspaceId, section } = await params;
  if (!workspaceSections.includes(section as WorkspaceSection) || section === 'overview')
    notFound();
  return <WorkspaceDetail workspaceId={workspaceId} section={section as WorkspaceSection} />;
}
