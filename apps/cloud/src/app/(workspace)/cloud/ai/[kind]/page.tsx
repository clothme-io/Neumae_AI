import { notFound } from 'next/navigation';
import { CloudAICreate, isAIKind } from '@/modules/cloud';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ project?: string; environment?: string }>;
}) {
  const { kind } = await params;
  if (!isAIKind(kind)) notFound();
  const { project, environment } = await searchParams;
  return <CloudAICreate kind={kind} projectId={project} environment={environment} />;
}
