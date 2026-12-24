import { ResearchProjectView } from '@/modules/labs';
export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string; experimentId: string }>;
}) {
  const { projectId, experimentId } = await params;
  return <ResearchProjectView id={projectId} section="experiments" experimentId={experimentId} />;
}
