import { notFound } from 'next/navigation';
import { CloudCreate, findGoal } from '@/modules/cloud';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ goal: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { goal } = await params;
  const offering = findGoal(goal);
  if (!offering) notFound();
  const { mode } = await searchParams;
  return <CloudCreate goal={offering} advancedByDefault={mode === 'advanced'} />;
}
