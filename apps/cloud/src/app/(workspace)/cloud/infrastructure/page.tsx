import { CloudInfrastructure } from '@/modules/cloud';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; environment?: string }>;
}) {
  const { project, environment } = await searchParams;
  return <CloudInfrastructure projectId={project} environment={environment} />;
}
