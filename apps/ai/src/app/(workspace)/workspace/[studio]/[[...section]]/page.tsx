import { findStudio, resolveTab, studios, StudioView } from '@/modules/workspace';
import { notFound } from 'next/navigation';
type Params = { studio: string; section?: string[] };
export function generateStaticParams() {
  return Object.entries(studios).flatMap(([studio, data]) => [
    { studio, section: [] },
    ...data.tabs.flatMap((tab) => [
      { studio, section: [tab.slug] },
      ...tab.records.map((record) => ({ studio, section: [tab.slug, record.id] })),
    ]),
  ]);
}
export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { studio, section } = await params;
  const data = findStudio(studio);
  const tab = data && resolveTab(data, section?.[0]);
  return { title: tab && data ? `${tab.title} · ${data.title}` : 'Workspace' };
}
export default async function Page({ params }: { params: Promise<Params> }) {
  const { studio, section = [] } = await params;
  const data = findStudio(studio);
  if (!data || section.length > 2) notFound();
  const tab = resolveTab(data, section[0]);
  if (!tab) notFound();
  const record = section[1] ? tab.records.find((r) => r.id === section[1]) : undefined;
  if (section[1] && !record) notFound();
  return <StudioView studioKey={studio} studio={data} tab={tab} record={record} />;
}
