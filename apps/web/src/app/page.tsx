import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  Cloud,
  Database,
  FlaskConical,
  Globe2,
  MessageCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { buttonClass } from '@neumae/ui';
import { BrandLockup } from '@/components/brand-lockup';
import { ThemeControl } from '@/components/theme-control';
import { LandingActions } from '@/components/landing-actions';

const products = [
  {
    name: 'personal',
    icon: MessageCircle,
    audience: 'For individuals and families',
    description: 'A personal intelligence experience for the way you live, learn and work.',
    details: ['Personal assistant', 'Customer-controlled memory', 'Portable profiles'],
  },
  {
    name: 'labs',
    icon: FlaskConical,
    audience: 'For researchers and contributors',
    description: 'A place to advance models together through research, engineering and data.',
    details: ['Model registry', 'Research collaboration', 'Dataset contributions'],
  },
  {
    name: 'cloud',
    icon: Cloud,
    audience: 'For developers and teams',
    description: 'The infrastructure for building, running and deploying your applications and AI.',
    details: ['Applications and services', 'Model deployment', 'Resource-based computing'],
  },
  {
    name: 'enterprise',
    icon: Building2,
    audience: 'For organizations and institutions',
    description: 'Build intelligence around your own knowledge, governance and infrastructure.',
    details: ['Private Living Models', 'Independent workspaces', 'Governed access'],
  },
] as const;

export default function Home() {
  return (
    <div className="landing-page entry-redesign">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="landing-header">
        <BrandLockup />
        <nav className="landing-links" aria-label="Public navigation">
          <a href="#products">Products</a>
          <Link href="/labs/models">Models</Link>
          <a href="#community">Community</a>
          <a href="#enterprise">Enterprise</a>
        </nav>
        <div className="landing-header-actions">
          <ThemeControl />
          <LandingActions />
        </div>
      </header>
      <main id="main-content">
        <section className="entry-hero" aria-labelledby="entry-title">
          <div className="entry-hero-content">
            <h1 id="entry-title">
              Intelligence built by the world,
              <br className="entry-desktop-break" /> for the world.
            </h1>
            <p>
              Help shape the future of intelligence. Explore AI for your everyday life, contribute
              to the models of tomorrow, and build on infrastructure you can make your own.
            </p>
            <div className="entry-hero-cta">
              <LandingActions hero />
              <Link className={buttonClass('secondary', 'lg')} href="/labs/models">
                Explore models
              </Link>
            </div>
            <p className="entry-hero-status">
              Development preview · Fictional accounts and data only
            </p>
          </div>
          <div className="entry-ecosystem">
            <div className="entry-network-input">
              <Users size={23} strokeWidth={1.5} />
              <div>
                <strong>People &amp; institutions</strong>
                <span>Research, expertise, and knowledge</span>
              </div>
            </div>
            <div className="entry-network-connector" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div className="entry-network-center">
              <Image
                src={brand.assets.symbol}
                width={48}
                height={48}
                className="brand-symbol"
                alt=""
              />
              <div>
                <strong>{brand.name} intelligence</strong>
                <span>Community-built model ecosystem</span>
              </div>
            </div>
            <div className="entry-network-connector" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div className="entry-network-output">
              <span>
                <MessageCircle size={18} /> Personal
              </span>
              <span>
                <FlaskConical size={18} /> Labs
              </span>
              <span>
                <Cloud size={18} /> Cloud
              </span>
              <span>
                <Building2 size={18} /> Enterprise
              </span>
            </div>
          </div>
        </section>

        <section id="products" className="entry-section entry-products">
          <div className="entry-section-heading">
            <h2>
              One intelligence ecosystem. <span>Built around you.</span>
            </h2>
            <p>
              Start with the experience that fits your goals. Your account can connect to others as
              you grow.
            </p>
          </div>
          <div className="entry-product-grid">
            {products.map(({ name, icon: Icon, audience, description, details }) => (
              <article className="entry-product" key={name}>
                <div className="entry-card-top">
                  <span className="entry-product-icon">
                    <Icon size={26} strokeWidth={1.6} />
                  </span>
                  <span className="entry-audience">{audience}</span>
                </div>
                <h3>{productName(name)}</h3>
                <p>{description}</p>
                <ul className="entry-product-features">
                  {details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section id="community" className="entry-community entry-section">
          <div className="entry-community-copy">
            <p className="entry-kicker">
              <Globe2 size={17} /> Open intelligence
            </p>
            <h2>The future of intelligence belongs to all of us.</h2>
            <p>
              We believe intelligence should be shaped by the collective ingenuity of humanity.
              Whether you develop models, design systems or bring subject-matter expertise, there is
              a way to contribute.
            </p>
            <div className="entry-section-actions">
              <Link href="/contribute" className={buttonClass('primary', 'lg')}>
                Become a contributor
              </Link>
              <Link href="/labs/models" className={buttonClass('secondary', 'lg')}>
                Explore the model registry
              </Link>
            </div>
          </div>
          <div className="entry-community-roles">
            <div>
              <FlaskConical size={22} />
              <span>
                <strong>Research</strong>
                <small>Experiment, evaluate and propose improvements.</small>
              </span>
            </div>
            <div>
              <BookOpen size={22} />
              <span>
                <strong>Engineering</strong>
                <small>Improve model architecture, training and systems.</small>
              </span>
            </div>
            <div>
              <Database size={22} />
              <span>
                <strong>Data and expertise</strong>
                <small>Contribute, annotate and validate knowledge without coding.</small>
              </span>
            </div>
          </div>
        </section>

        <section id="enterprise" className="entry-section entry-enterprise">
          <div>
            <p className="entry-kicker">
              <ShieldCheck size={17} /> Intelligence on your terms
            </p>
            <h2>Your knowledge. Your control.</h2>
            <p>
              Our direction is an ecosystem where people and institutions can own their
              intelligence, choose their infrastructure and control how their knowledge is used.
            </p>
          </div>
          <div className="entry-enterprise-points">
            <div>
              <strong>Ownership &amp; portability</strong>
              <p>Independent profiles and interoperable intelligence.</p>
            </div>
            <div>
              <strong>Private institutional intelligence</strong>
              <p>Living Models and governed knowledge under organizational control.</p>
            </div>
            <div>
              <strong>Flexible computing</strong>
              <p>
                Use supported models and dedicated resources without a mandatory per-token charge
                for dedicated deployments.
              </p>
            </div>
          </div>
        </section>

        <section className="entry-next">
          <h2>Find your place in {brand.name}.</h2>
          <p>One identity. Start with the experience you need today.</p>
          <LandingActions hero />
        </section>
      </main>
      <footer className="entry-footer">
        <div>
          <BrandLockup />
          <p>Intelligence built by the world, for the world.</p>
        </div>
        <div>
          <strong>Explore</strong>
          <a href="#products">Products</a>
          <Link href="/labs/models">Model registry</Link>
          <a href="#enterprise">Enterprise</a>
        </div>
        <div>
          <strong>Community</strong>
          <Link href="/contribute">Contributor programme</Link>
          <Link href="/contribute/apply">
            Apply to contribute <ArrowUpRight size={13} />
          </Link>
        </div>
        <div>
          <strong>Account</strong>
          <Link href="/sign-in">Log in</Link>
          <Link href="/sign-up">Create account</Link>
          <span>UI preview · v{brand.previewVersion}</span>
        </div>
      </footer>
    </div>
  );
}
