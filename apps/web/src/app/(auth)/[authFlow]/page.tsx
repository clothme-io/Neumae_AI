import { notFound } from 'next/navigation';
import { AuthView, authFlows, isAuthFlow } from '@/modules/identity';
export const dynamicParams = false;
export function generateStaticParams() {
  return authFlows.map((authFlow) => ({ authFlow }));
}
export default async function Page({ params }: { params: Promise<{ authFlow: string }> }) {
  const { authFlow } = await params;
  if (!isAuthFlow(authFlow)) notFound();
  return <AuthView key={authFlow} flow={authFlow} />;
}
