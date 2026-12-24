import { notFound } from 'next/navigation';
import { onboardingPaths } from '@neumae/contracts';
import { OnboardingView, isOnboardingPath } from '@/modules/onboarding';
export const dynamicParams = false;
export function generateStaticParams() {
  return onboardingPaths.map((path) => ({ path }));
}
export default async function Page({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  if (!isOnboardingPath(path)) notFound();
  return <OnboardingView key={path} initialPath={path} />;
}
