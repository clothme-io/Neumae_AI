import { CloudAIDetail } from '@/modules/cloud';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ serviceId: string }>;
  searchParams: Promise<{ project?: string }>;
}) {
  const { serviceId } = await params;
  const { project } = await searchParams;
  return <CloudAIDetail projectId={project} serviceId={serviceId} />;
}
