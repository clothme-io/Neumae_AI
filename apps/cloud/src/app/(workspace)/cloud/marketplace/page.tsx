import { CloudMarketplace } from '@/modules/cloud';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; environment?: string }>;
}) {
  const { project, environment } = await searchParams;
  return <CloudMarketplace projectId={project} environment={environment} />;
}
