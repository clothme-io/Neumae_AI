import { releases, Playground, selectPlaygroundModel } from '@/modules/labs';
export const metadata = { title: 'Model playground' };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const models = await releases.playgroundModels();
  const initialModel = selectPlaygroundModel(
    models,
    typeof query.model === 'string' ? query.model : undefined,
    typeof query.version === 'string' ? query.version : undefined,
  );
  return (
    <Playground
      models={models}
      initialModel={initialModel}
      invalidSelection={!!query.model && !initialModel}
    />
  );
}
