import { NewProposal } from '@/modules/labs';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = await searchParams;
  const first = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);
  return (
    <NewProposal
      projectId={first(q.project)}
      experimentId={first(q.experiment)}
      datasetId={first(q.dataset)}
      versionId={first(q.version)}
    />
  );
}
