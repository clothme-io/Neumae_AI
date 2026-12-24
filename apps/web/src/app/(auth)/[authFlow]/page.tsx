import { notFound } from 'next/navigation';
import { contributorDisciplines } from '@neumae/contracts';
import { AuthView, authFlows, isAuthFlow } from '@/modules/identity';
export const dynamicParams = false;
export function generateStaticParams() {
  return authFlows.map((authFlow) => ({ authFlow }));
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ authFlow: string }>;
  searchParams: Promise<{ next?: string; track?: string; invited?: string }>;
}) {
  const { authFlow } = await params;
  if (!isAuthFlow(authFlow)) notFound();
  const { next, track, invited } = await searchParams;
  const query = new URLSearchParams();
  if (typeof track === 'string' && contributorDisciplines.some((d) => d === track))
    query.set('track', track);
  if (invited === '1') query.set('invited', '1');
  const continuation =
    authFlow === 'sign-in' && next === 'contributor'
      ? '/contribute/apply' + (query.size ? '?' + query.toString() : '')
      : undefined;
  return <AuthView key={authFlow} flow={authFlow} continuation={continuation} />;
}
