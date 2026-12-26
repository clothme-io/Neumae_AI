import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Workflow,
  Activity,
  Database,
  Cpu,
  Server,
  ShieldCheck,
  UserRound,
  Store,
  Rocket,
  Building2,
  Landmark,
  GraduationCap,
  Layers,
} from 'lucide-react';
import { brand, productName, siteHref } from '@neumae/brand';
import {
  BrandLockup,
  LandingActions,
  ThemeControl,
  FooterAccountLinks,
} from '@neumae/account/chrome';
import { buttonClass } from '@neumae/ui';

const capabilities = [
  {
    id: 'train',
    label: 'Train',
    title: 'Make intelligence your own.',
    copy: 'Adapt a model to your goals using knowledge and data you authorize. Start with a compatible base model and evaluate the results before deployment.',
    Icon: BrainCircuit,
    features: [
      'Dataset preparation',
      'Model adaptation and fine-tuning',
      'Evaluation and checkpoints',
    ],
  },
  {
    id: 'serve',
    label: 'Serve',
    title: 'Put your intelligence to work.',
    copy: 'Deploy intelligence for your own use, applications, assistants and workflows. Choose managed or dedicated resources to suit your workload.',
    Icon: Server,
    features: [
      'Private and managed deployments',
      'Inference and application hosting',
      'Resource-based compute',
    ],
  },
  {
    id: 'improve',
    label: 'Improve',
    title: 'Intelligence that evolves with you.',
    copy: 'Learn from approved feedback, evaluate changes independently and promote new model versions when they are ready. Keep control over what your intelligence learns.',
    Icon: Activity,
    features: [
      'Authorized feedback and knowledge',
      'Continuous evaluation',
      'Versioning and controlled releases',
    ],
  },
] as const;
const audiences = [
  {
    label: 'Personal',
    title: 'Intelligence that grows with you',
    copy: 'Learn, work and create with your own controlled personal intelligence.',
    href: '/personal',
    Icon: UserRound,
  },
  {
    label: 'Small businesses',
    title: 'Make everyday work smarter',
    copy: 'Adapt intelligence for customer support, operations and business knowledge.',
    href: '/enterprise',
    Icon: Store,
  },
  {
    label: 'Startups',
    title: 'Build products with intelligence',
    copy: 'Train models and deploy applications without building your own infrastructure.',
    href: '/cloud',
    Icon: Rocket,
  },
  {
    label: 'Enterprises',
    title: 'Build your own Living Models',
    copy: 'Develop private intelligence around authorized institutional knowledge.',
    href: '/enterprise',
    Icon: Building2,
  },
  {
    label: 'Governments',
    title: 'Develop governed intelligence',
    copy: 'Explore controlled deployments suited to public services and institutional oversight.',
    href: '/enterprise',
    Icon: Landmark,
  },
  {
    label: 'Institutions',
    title: 'Advance knowledge and research',
    copy: 'Create intelligence for education, research and specialist knowledge.',
    href: '/enterprise',
    Icon: GraduationCap,
  },
] as const;
export function CloudLanding() {
  return (
    <div className="cloud-site">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="cloud-header">
        <div className="cloud-wrap cloud-header-inner">
          <div className="cloud-brand">
            <BrandLockup />
            <span>Cloud</span>
          </div>
          <nav aria-label="Cloud navigation">
            <Link href="#train">Train</Link>
            <Link href="#serve">Serve</Link>
            <Link href="#improve">Improve</Link>
            <Link href="#solutions">Solutions</Link>
            <Link href="/templates">Templates</Link>
          </nav>
          <div className="cloud-header-actions">
            <ThemeControl />
            <LandingActions />
          </div>
        </div>
      </header>
      <main id="main-content" className="cloud-wrap">
        <section className="cloud-hero">
          <div className="cloud-hero-copy">
            <p className="cloud-eyebrow">Intelligence for every ambition</p>
            <h1>Intelligence that belongs to you.</h1>
            <p className="cloud-lead">
              Train, serve and continuously improve intelligence — from your everyday life to the
              world&apos;s largest institutions.
            </p>
            <div className="cloud-actions">
              <Link href="/sign-up" className={buttonClass('primary', 'lg')}>
                Get started <ArrowRight size={18} />
              </Link>
              <Link href="#train" className={buttonClass('secondary', 'lg')}>
                Explore the platform
              </Link>
            </div>
            <p className="cloud-preview-note">
              Development preview. Model training, serving and compute are not connected yet.
            </p>
          </div>
          <div className="cloud-lifecycle" aria-label="Illustrative intelligence lifecycle">
            <div className="cloud-lifecycle-top">
              <span>
                <Layers size={18} /> Your intelligence
              </span>
              <span className="cloud-model-note">Illustrative workflow</span>
            </div>
            <div className="cloud-source">
              <Database size={22} />
              <div>
                <strong>Your knowledge</strong>
                <small>Authorized data & expertise</small>
              </div>
            </div>
            <div className="cloud-lifecycle-wire" />
            <div className="cloud-steps">
              {capabilities.map(({ label, Icon, id }) => (
                <Link href={'#' + id} key={id}>
                  <Icon size={25} />
                  <strong>{label}</strong>
                  <ArrowRight size={14} />
                </Link>
              ))}
            </div>
            <div className="cloud-lifecycle-wire" />
            <div className="cloud-source cloud-output">
              <Workflow size={22} />
              <div>
                <strong>Your applications & agents</strong>
                <small>Personal · Business · Institutional</small>
              </div>
            </div>
            <div className="cloud-loop">
              <ShieldCheck size={17} /> Approved feedback and evaluation return to the model
            </div>
          </div>
        </section>
        <section className="cloud-capabilities" aria-labelledby="cloud-capability-title">
          <div className="cloud-section-title">
            <h2 id="cloud-capability-title">The complete intelligence lifecycle.</h2>
            <p>
              One platform designed to take intelligence from an idea to everyday use, and keep
              improving it.
            </p>
          </div>
          {capabilities.map(({ id, label, title, copy, Icon, features }) => (
            <article id={id} key={id} className="cloud-capability">
              <div className="cloud-capability-label">
                <Icon size={31} />
                <h3>{label}</h3>
              </div>
              <div>
                <h4>{title}</h4>
                <p>{copy}</p>
              </div>
              <ul>
                {features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
        <section id="solutions" className="cloud-audience">
          <div className="cloud-section-title">
            <h2>For everyone building a better future.</h2>
            <p>
              From one person adapting their intelligence to an organization deploying its own
              models.
            </p>
          </div>
          <div className="cloud-audience-grid">
            {audiences.map(({ label, title, copy, href, Icon }) => (
              <article key={label}>
                <Icon size={25} />
                <p className="cloud-audience-label">{label}</p>
                <h3>{title}</h3>
                <p>{copy}</p>
                <Link href={href}>
                  Explore {label.toLowerCase()} <ArrowUpRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section className="cloud-infrastructure">
          <div>
            <Cpu size={29} />
            <h2>Infrastructure for intelligence and everything around it.</h2>
            <p>
              Deploy applications, services and databases alongside your AI workloads.
              Resource-based dedicated computing is planned without mandatory per-token charges.
            </p>
            <div className="cloud-actions">
              <Link className={buttonClass('primary')} href="/cloud">
                Explore Cloud <ArrowRight size={16} />
              </Link>
              <Link className={buttonClass('secondary')} href="/templates">
                Explore templates
              </Link>
            </div>
          </div>
          <div className="cloud-infra-list">
            {[
              ['Applications', 'Web apps and APIs'],
              ['Data', 'Databases and knowledge'],
              ['Compute', 'Training and inference'],
              ['Templates', 'Repeatable deployments'],
            ].map(([title, description]) => (
              <div key={title}>
                <Server size={19} />
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="cloud-ownership">
          <ShieldCheck size={34} />
          <div>
            <h2>Your data. Your intelligence. Your control.</h2>
            <p>
              Our design principles prioritize authorized data use, customer ownership, private
              deployment options and model portability. Production security and ownership controls
              remain subject to implementation and verification.
            </p>
          </div>
        </section>
      </main>
      <footer className="cloud-wrap cloud-footer">
        <div className="cloud-brand">
          <BrandLockup />
          <span>Cloud</span>
        </div>
        <span>{brand.community.tagline}</span>
        <Link href={siteHref('foundation')}>
          {productName('foundation')} <ArrowUpRight size={14} />
        </Link>
        <FooterAccountLinks />
      </footer>
    </div>
  );
}
