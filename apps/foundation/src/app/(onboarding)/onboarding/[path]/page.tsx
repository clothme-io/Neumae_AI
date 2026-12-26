import { notFound } from 'next/navigation';
import { surfacePaths, surfaceAllowsPath } from '@neumae/account';
import { OnboardingView } from '@neumae/account/onboarding';
export const dynamicParams = false;
export function generateStaticParams() {
  return surfacePaths.foundation.map((path) => ({ path }));
}
export default async function Page({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  if (!surfaceAllowsPath('foundation', path)) notFound();
  return <OnboardingView key={path} initialPath={path} />;
}
