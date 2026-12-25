import { NewReleaseCandidate } from '@/modules/labs';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ proposal?: string }>;
}) {
  return <NewReleaseCandidate proposalId={(await searchParams).proposal} />;
}
