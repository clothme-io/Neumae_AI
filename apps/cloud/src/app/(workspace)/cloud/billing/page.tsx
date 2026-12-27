import { CloudBilling } from '@/modules/cloud';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; environment?: string; service?: string }>;
}) {
  const { project, environment, service } = await searchParams;
  return <CloudBilling projectId={project} environment={environment} serviceId={service} />;
}
