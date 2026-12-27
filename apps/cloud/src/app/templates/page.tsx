import Link from 'next/link';
import { Database, Boxes, BrainCircuit, ArrowLeft } from 'lucide-react';
import { BrandLockup, ThemeControl } from '@neumae/account/chrome';
import { Badge, Card, buttonClass } from '@neumae/ui';
export default function Templates() {
  return (
    <div className="cloud-wrap cloud-templates">
      <header>
        <BrandLockup />
        <ThemeControl />
      </header>
      <Link href="/" className={buttonClass('ghost')}>
        <ArrowLeft size={16} /> Back to Cloud
      </Link>
      <h1>Deployment templates</h1>
      <p className="lead">
        Start from a reusable infrastructure recipe. Explore reusable recipes in your Cloud
        workspace. Plans can be saved for review; live deployment and contributor publishing are not
        connected.
      </p>
      <Link href="/cloud/templates" className={buttonClass('primary')}>
        Browse Cloud templates
      </Link>
      <div className="cloud-audience-grid">
        {[
          { name: 'Web application', copy: 'An application and database.', Icon: Boxes },
          { name: 'Database', copy: 'A dedicated data service.', Icon: Database },
          {
            name: 'Model serving',
            copy: 'An inference endpoint with a compatible model.',
            Icon: BrainCircuit,
          },
        ].map(({ name, copy, Icon }) => (
          <Card key={name}>
            <Icon size={25} />
            <h2>{name}</h2>
            <p>{copy}</p>
            <Badge>Planned</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
}
