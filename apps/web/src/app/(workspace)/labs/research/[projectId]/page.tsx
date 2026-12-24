import { ResearchProjectView } from '@/modules/labs';
export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return <ResearchProjectView id={projectId} />;
}
