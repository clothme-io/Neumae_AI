import Link from 'next/link';
import { redirect } from 'next/navigation';
import { siteOrigin, productName } from '@neumae/brand';
export default function Community() {
  const origin = siteOrigin('foundation');
  if (origin) redirect(origin);
  return (
    <main className="not-found">
      <h1>{productName('foundation')}</h1>
      <p>The Foundation website link will be configured for this deployment.</p>
      <Link href="/" className="ui-button ui-button--primary">
        Return to Cloud
      </Link>
    </main>
  );
}
