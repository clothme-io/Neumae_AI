import { CloudProjectDetail } from '@/modules/cloud';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ environment?: string }>;
}) {
  const { projectId } = await params;
  const { environment } = await searchParams;
  return <CloudProjectDetail projectId={projectId} initialEnvironment={environment} />;
}
