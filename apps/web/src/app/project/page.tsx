import { FrontierProject } from '@/modules/community';
import { brand } from '@neumae/brand';

export const metadata = { title: brand.community.flagshipPublicTitle };

export default function ProjectPage() {
  return <FrontierProject />;
}
