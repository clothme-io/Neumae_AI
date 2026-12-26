import { redirect } from 'next/navigation';
import { siteHref } from '@neumae/brand';
export default function Page() {
  redirect(siteHref('foundation', '/labs'));
}
