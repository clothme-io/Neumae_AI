import { notFound } from 'next/navigation';
import { releases, ModelDetail, parseReleaseTab } from '@/modules/labs';
export default async function ModelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const version = typeof query.version === 'string' ? query.version : undefined;
  const result = await releases.detail(id, version);
  if (!result) notFound();
  return <ModelDetail {...result} tab={parseReleaseTab(query.tab)} />;
}
