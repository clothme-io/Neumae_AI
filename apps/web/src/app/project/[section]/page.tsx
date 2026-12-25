import { notFound } from 'next/navigation';
import { FrontierProject, isPublicSection, publicSections } from '@/modules/community';

export function generateStaticParams() {
  return publicSections.map((section) => ({ section }));
}
export default async function PublicProjectSection({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isPublicSection(section)) notFound();
  return <FrontierProject section={section} />;
}
