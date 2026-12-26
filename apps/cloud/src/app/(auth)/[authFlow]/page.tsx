import { surfaceAllowsContinuation } from '@neumae/account';
import { notFound } from 'next/navigation';
import {
  AuthView,
  authFlows,
  isAuthFlow,
  resolveSignInContinuation,
} from '@neumae/account/identity';
export const dynamicParams = false;
export function generateStaticParams() {
  return authFlows
    .filter(
      (flow) =>
        flow !== 'accept-invitation' || process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected',
    )
    .map((authFlow) => ({ authFlow }));
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ authFlow: string }>;
  searchParams: Promise<{ next?: string; track?: string; invited?: string }>;
}) {
  const { authFlow } = await params;
  if (
    !isAuthFlow(authFlow) ||
    (authFlow === 'accept-invitation' &&
      process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE !== 'connected')
  )
    notFound();
  const { next, track, invited } = await searchParams;
  const continuation =
    authFlow === 'sign-in' ? resolveSignInContinuation(next, track, invited) : undefined;
  return (
    <AuthView
      key={authFlow}
      flow={authFlow}
      continuation={
        continuation && surfaceAllowsContinuation('cloud', continuation) ? continuation : undefined
      }
    />
  );
}
