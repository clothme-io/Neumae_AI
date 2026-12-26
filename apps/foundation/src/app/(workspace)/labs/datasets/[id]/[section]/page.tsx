import { DatasetPage } from '@/modules/datasets';
export default async function Page({
  params,
}: {
  params: Promise<{ id: string; section: string }>;
}) {
  const { id, section } = await params;
  return <DatasetPage id={id} section={section} />;
}
