import { notFound, redirect } from 'next/navigation';
import {
  FrontierProject,
  isPublicSection,
  isCommunitySectionAvailable,
  publicSections,
} from '@/modules/community';

export function generateStaticParams() {
  return publicSections.filter(isCommunitySectionAvailable).map((section) => ({ section }));
}
export default async function PublicProjectSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isPublicSection(section)) notFound();
  if (!isCommunitySectionAvailable(section)) redirect('/project');
  return <FrontierProject section={section} />;
}
