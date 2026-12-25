import { CommunityHome, parseHomeSection } from '@/modules/community';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  return <CommunityHome section={parseHomeSection(tab)} />;
}
