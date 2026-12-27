import { CloudTemplates } from '@/modules/cloud';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; environment?: string }>;
}) {
  const { project, environment } = await searchParams;
  return <CloudTemplates projectId={project} environment={environment} />;
}
