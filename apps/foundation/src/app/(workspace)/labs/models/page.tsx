import { registry, RegistryView, parseRegistryFilter } from '@/modules/labs';
import { Suspense } from 'react';
import RegistryLoading from '@/components/registry-loading';
export const metadata = { title: 'Model registry' };
export default async function ModelsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filter = parseRegistryFilter(await searchParams);
  return (
    <Suspense fallback={<RegistryLoading />}>
      <RegistryContent filter={filter} />
    </Suspense>
  );
}
async function RegistryContent({ filter }: { filter: ReturnType<typeof parseRegistryFilter> }) {
  const { models, total } = await registry.list(filter);
  return <RegistryView models={models} total={total} filter={filter} />;
}
