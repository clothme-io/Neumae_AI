import { ResearchProjectView } from '@/modules/labs';
export default async function Page({
  params,
}: {
  params: Promise<{ projectId: string; section: string }>;
}) {
  const { projectId, section } = await params;
  return <ResearchProjectView id={projectId} section={section} />;
}
