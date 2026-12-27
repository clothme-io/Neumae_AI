import { notFound } from 'next/navigation';
import { CloudInfraCreate, isInfraKind } from '@/modules/cloud';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ project?: string; environment?: string; draft?: string }>;
}) {
  const { kind } = await params;
  if (!isInfraKind(kind)) notFound();
  const { project, environment, draft } = await searchParams;
  return (
    <CloudInfraCreate
      kind={kind}
      projectId={project}
      environment={environment}
      marketplaceToken={draft}
    />
  );
}
