import { CloudObservability } from '@/modules/cloud';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; environment?: string; service?: string }>;
}) {
  const { project, environment, service } = await searchParams;
  return <CloudObservability projectId={project} environment={environment} serviceId={service} />;
}
