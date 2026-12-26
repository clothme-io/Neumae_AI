import { redirect } from 'next/navigation';
import { ContributorApplicationWizard, isDiscipline } from '@/modules/labs';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ track?: string; invited?: string }>;
}) {
  if (process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected')
    redirect('/labs/contributors/application');
  const { track, invited } = await searchParams;
  return (
    <ContributorApplicationWizard
      initialTrack={track && isDiscipline(track) ? track : undefined}
      invited={invited === '1'}
    />
  );
}
