import { CloudInfraDetail } from '@/modules/cloud';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ serviceId: string }>;
  searchParams: Promise<{ project?: string }>;
}) {
  const { serviceId } = await params;
  const { project } = await searchParams;
  return <CloudInfraDetail projectId={project} serviceId={serviceId} />;
}
