import { notFound } from 'next/navigation';
import { AuthView, authFlows, isAuthFlow, resolveSignInContinuation } from '@/modules/identity';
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
  const continuation =
    authFlow === 'sign-in' ? resolveSignInContinuation(next, track, invited) : undefined;
  return <AuthView key={authFlow} flow={authFlow} continuation={continuation} />;
}
