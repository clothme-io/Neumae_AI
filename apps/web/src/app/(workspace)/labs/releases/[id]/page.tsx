import { ReleaseCandidateDetail } from '@/modules/labs';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ReleaseCandidateDetail id={(await params).id} />;
}
