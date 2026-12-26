import Link from 'next/link';
import { redirect } from 'next/navigation';
import { siteOrigin, productName } from '@neumae/brand';
export default function Commercial() {
  const origin = siteOrigin('cloud');
  if (origin) redirect(origin);
  return (
    <main className="not-found">
      <h1>{productName('cloud')}</h1>
      <p>The separate commercial website is being prepared.</p>
      <Link href="/" className="ui-button ui-button--primary">
        Return to the Foundation
      </Link>
    </main>
  );
}
