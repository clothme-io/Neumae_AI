import { ContributorApplicationWizard, isDiscipline } from '@/modules/labs';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ track?: string; invited?: string }>;
}) {
  const { track, invited } = await searchParams;
  return (
    <ContributorApplicationWizard
      initialTrack={track && isDiscipline(track) ? track : undefined}
      invited={invited === '1'}
    />
  );
}
