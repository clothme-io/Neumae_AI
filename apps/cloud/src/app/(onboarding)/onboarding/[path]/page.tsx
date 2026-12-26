import { notFound } from 'next/navigation';
import { surfacePaths, surfaceAllowsPath } from '@neumae/account';
import { OnboardingView } from '@neumae/account/onboarding';
export const dynamicParams = false;
export function generateStaticParams() {
  return surfacePaths.cloud.map((path) => ({ path }));
}
export default async function Page({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  if (!surfaceAllowsPath('cloud', path)) notFound();
  return <OnboardingView key={path} initialPath={path} />;
}
