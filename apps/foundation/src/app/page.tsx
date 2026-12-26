import { redirect } from 'next/navigation';
import { CommunityHome, isCommunitySectionAvailable, parseHomeSection } from '@/modules/community';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  if (typeof tab === 'string' && !isCommunitySectionAvailable(tab)) redirect('/');
  return <CommunityHome section={parseHomeSection(tab)} />;
}
