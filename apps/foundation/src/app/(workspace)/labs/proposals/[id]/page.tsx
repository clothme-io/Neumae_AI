import { ProposalDetail } from '@/modules/labs';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProposalDetail id={(await params).id} />;
}
