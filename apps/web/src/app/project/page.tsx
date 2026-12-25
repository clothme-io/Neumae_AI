import { FrontierProject } from '@/modules/community';
import { brand } from '@neumae/brand';

export const metadata = { title: `${brand.name} ${brand.community.flagshipSuffix}` };

export default function ProjectPage() {
  return <FrontierProject />;
}
