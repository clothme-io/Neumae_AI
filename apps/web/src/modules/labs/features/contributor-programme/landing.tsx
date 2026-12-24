import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  Code2,
  Database,
  FlaskConical,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { Card, buttonClass } from '@neumae/ui';
import { contributorDisciplines } from '@neumae/contracts';
import { levels, tracks } from '../../domain/contributors';
const icons = { researcher: FlaskConical, engineer: Code2, 'data-contributor': Database };
export function ContributorProgramme() {
  return (
    <div className="contributor-landing">
      <nav className="contributor-public-nav" aria-label="Programme navigation">
        <span>{productName('labs')}</span>
        <div>
          <Link href="/labs/models">Models</Link>
          <Link href="/labs/playground">Playground</Link>
          <Link href="/sign-in">Sign in</Link>
        </div>
      </nav>
      <section className="contributor-hero">
        <p className="eyebrow">Founding Contributor Programme</p>
        <h1>Intelligence built by the world, for the world.</h1>
        <p className="lead">
          Help shape the future of intelligence through research, engineering, knowledge and
          collaboration. Build with the community, from your browser.
        </p>
        <div className="contributor-actions">
          <Link href="/contribute/apply" className={buttonClass('primary', 'lg')}>
            Apply to contribute <ArrowRight size={17} />
          </Link>
          <Link href="/labs/models" className={buttonClass('secondary', 'lg')}>
            Explore models <ArrowUpRight size={16} />
          </Link>
        </div>
        <p className="muted-copy">
          Application demonstration only. No real applications or funded commitments are being
          accepted.
        </p>
      </section>
      <section className="contributor-section">
        <h2>How would you like to contribute?</h2>
        <div className="contributor-grid three">
          {contributorDisciplines.map((d) => {
            const Icon = icons[d];
            return (
              <Card key={d} className="contributor-track">
                <Icon size={26} strokeWidth={1.65} />
                <h3>{tracks[d].label}</h3>
                <p>{tracks[d].description}</p>
                <Link className="text-link" href={'/contribute/apply?track=' + d}>
                  Explore {tracks[d].label.toLowerCase()} application <ArrowRight size={15} />
                </Link>
              </Card>
            );
          })}
        </div>
        <p className="muted-copy">
          No degree or programming experience is required for data and knowledge contributions.
          Combine disciplines as your expertise grows.
        </p>
      </section>
      <section className="contributor-section">
        <h2>Build intelligence together</h2>
        <div className="contributor-grid three">
          <Card className="contributor-track">
            <BookOpen size={24} />
            <h3>Research & compute</h3>
            <p>
              Planned browser-based research environments, governed compute access and funded
              research opportunities.
            </p>
          </Card>
          <Card className="contributor-track">
            <Users size={24} />
            <h3>Recognition & Shared Success</h3>
            <p>
              Recognize validated contributions, with funded rewards and the approved
              eligible-surplus programme when operational.
            </p>
          </Card>
          <Card className="contributor-track">
            <ShieldCheck size={24} />
            <h3>Independent review</h3>
            <p>
              Transparent attribution, scoped permissions, review and appeals. Acceptance does not
              guarantee compute or compensation.
            </p>
          </Card>
        </div>
      </section>
      <section className="contributor-section">
        <h2>Progress through contribution</h2>
        <Card className="contributor-levels">
          {levels.map((l) => (
            <div key={l.level}>
              <span className="contributor-level-number">{l.level}</span>
              <div>
                <strong>{l.label}</strong>
                <p>{l.description}</p>
              </div>
            </div>
          ))}
        </Card>
        <p className="muted-copy">
          Founding Contributor is historical recognition. Core Maintainer is a separate scoped
          technical responsibility.
        </p>
      </section>
      <Card className="contributor-invite">
        <div>
          <h2>Invited to contribute?</h2>
          <p>
            Use the sample programme invitation in the application. You can also apply directly.
          </p>
        </div>
        <Link className={buttonClass('secondary')} href="/contribute/apply?invited=1">
          Enter invitation code
        </Link>
      </Card>
      <p className="muted-copy">
        {brand.name} is building a community-driven intelligence ecosystem. This is a UI development
        preview, not a public launch.
      </p>
    </div>
  );
}
