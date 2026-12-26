import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Activity,
  Cpu,
  Server,
  ShieldCheck,
  UserRound,
  Store,
  Rocket,
  Building2,
  Landmark,
  GraduationCap,
  Settings2,
  LockKeyhole,
  ClipboardCheck,
  Sparkles,
} from 'lucide-react';
import { brand, productName, siteHref } from '@neumae/brand';
import {
  BrandLockup,
  LandingActions,
  ThemeControl,
  FooterAccountLinks,
} from '@neumae/account/chrome';
import { buttonClass } from '@neumae/ui';
import { LifecycleVisual } from './lifecycle-visuals';

const capabilities = [
  {
    id: 'train',
    label: 'Auto-train',
    summary: 'No specialist expertise required',
    title: 'Your intelligence, without the training expertise.',
    copy: `Start with your goals, not a machine learning course. ${productName('cloud')} is designed to automate the steps of adapting intelligence to your authorized data and knowledge.`,
    Icon: BrainCircuit,
    features: [
      [
        'Begin with what you know',
        'Provide the information you want your intelligence to understand. The platform prepares authorized inputs and selects an appropriate adaptation approach.',
      ],
      [
        'Let the platform handle the technical work',
        'Automated preparation, fine-tuning when useful, and evaluation are designed to reduce the need for specialist knowledge. Advanced users can configure their own workflow.',
      ],
      [
        'Stay in control of learning',
        'Choose what can be used, set limits on compute and review candidate updates before they are deployed.',
      ],
    ],
  },
  {
    id: 'serve',
    label: 'Serve',
    summary: 'Personal, business and institutional use',
    title: 'Give your intelligence a place in your life and work.',
    copy: 'Use your intelligence as a personal assistant, connect it to your business, or deploy it within applications and services.',
    Icon: Server,
    features: [
      [
        'Start with a simple experience',
        'Use an assistant or agent without managing servers. Connect private knowledge when you choose.',
      ],
      [
        'Build intelligence into your products',
        'Use APIs and managed or dedicated deployments for applications, agents and specialized services.',
      ],
      [
        'Choose the resources you need',
        'Scale compute for your workload with planned resource-based dedicated billing, not mandatory per-token charges for dedicated deployments.',
      ],
    ],
  },
  {
    id: 'improve',
    label: 'Improve',
    summary: 'Learn with your permission',
    title: 'Intelligence that grows with you.',
    copy: 'Keep intelligence aligned with changing needs through authorized feedback, new knowledge and a controlled update process.',
    Icon: Activity,
    features: [
      [
        'Learn from what you authorize',
        'Opt in to relevant feedback, corrections and new knowledge. Memory and model adaptation remain separate controls.',
      ],
      [
        'Evaluate before making a change',
        'Assess candidate updates for quality and safety. Keep versions and compare results before approving releases.',
      ],
      [
        'Keep the ability to change course',
        'Pause auto-training, withdraw permissions for future use, and choose which approved model version to serve.',
      ],
    ],
  },
] as const;
const audiences = [
  {
    label: 'Personal',
    title: 'Intelligence that grows with you',
    copy: 'Use intelligence for everyday life and let it adapt to your preferences when you opt in.',
    href: '/personal',
    Icon: UserRound,
  },
  {
    label: 'Small businesses',
    title: 'Make everyday work smarter',
    copy: 'Put your business knowledge to work without needing an AI engineering team.',
    href: '/enterprise',
    Icon: Store,
  },
  {
    label: 'Startups',
    title: 'Build products with intelligence',
    copy: 'Build AI-powered products with automated training and flexible deployment options.',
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
            <span>{brand.products.cloud}</span>
          </div>
          <nav aria-label="Cloud navigation">
            <Link href="#train">Auto-train</Link>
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
        <section className="cloud-hero" aria-labelledby="cloud-hero-title">
          <div className="cloud-hero-copy">
            <h1 id="cloud-hero-title">Intelligence that belongs to you.</h1>
            <p className="cloud-lead">
              Automatically train, serve and continuously improve intelligence for your everyday
              life and business — no specialist AI expertise required.
            </p>
            <p className="cloud-hero-audience">
              For individuals, small businesses, startups, enterprises, governments and
              institutions.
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
              Development preview. Auto-training, model serving and compute are not connected yet.
            </p>
          </div>
          <div className="cloud-hero-lifecycle" aria-label="Explore the intelligence lifecycle">
            {capabilities.map(({ id, label, summary, Icon }) => (
              <Link href={'#' + id} key={id}>
                <span className="cloud-lifecycle-icon">
                  <Icon size={26} />
                </span>
                <span>
                  <strong>{label}</strong>
                  <small>{summary}</small>
                </span>
                <ArrowRight size={18} />
              </Link>
            ))}
          </div>
        </section>
        <section className="cloud-capabilities" aria-labelledby="cloud-capability-title">
          <div className="cloud-section-title cloud-section-title-centered">
            <h2 id="cloud-capability-title">The complete intelligence lifecycle.</h2>
            <p>
              From your first conversation to an intelligence model that supports an entire
              organization. Start simply, and let your intelligence evolve with you.
            </p>
          </div>
          <div className="cloud-capability-stack">
            {capabilities.map(({ id, label, title, copy, Icon, features }) => (
              <article id={id} key={id} className="cloud-capability">
                <LifecycleVisual capability={id} />
                <div className="cloud-capability-content">
                  <div className="cloud-capability-label">
                    <Icon size={18} />
                    <h3>{label}</h3>
                  </div>
                  <h4>{title}</h4>
                  <p>{copy}</p>
                  <dl className="cloud-feature-list">
                    {features.map(([feature, description]) => (
                      <div key={feature}>
                        <dt>{feature}</dt>
                        <dd>{description}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </article>
            ))}
          </div>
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
        <section className="cloud-modes" aria-labelledby="cloud-modes-title">
          <div className="cloud-section-title cloud-section-title-centered">
            <h2 id="cloud-modes-title">Start simply. Take control when you need it.</h2>
            <p>
              Choose a level of control that fits you, from everyday intelligence to a dedicated
              model and infrastructure environment.
            </p>
          </div>
          <div className="cloud-mode-grid">
            {[
              {
                title: 'Automatic',
                copy: 'Use intelligence naturally. Opt in to adaptation and choose your data, learning permissions and limits. The platform is designed to handle the technical steps.',
                Icon: Sparkles,
                href: '/personal',
                action: 'Start with an assistant',
              },
              {
                title: 'Configurable',
                copy: 'For developers and teams that want to choose compatible models, training objectives, evaluation and deployment settings themselves.',
                Icon: Settings2,
                href: '/cloud',
                action: 'Explore Cloud projects',
              },
              {
                title: 'Dedicated',
                copy: 'For organizations that need private Living Models, dedicated resources, administrative oversight and controlled model releases.',
                Icon: LockKeyhole,
                href: '/enterprise',
                action: 'Explore dedicated intelligence',
              },
            ].map(({ title, copy, Icon, href, action }) => (
              <article key={title}>
                <Icon size={30} />
                <h3>{title}</h3>
                <p>{copy}</p>
                <Link href={href}>
                  {action} <ArrowUpRight size={15} />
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
        <section className="cloud-ownership" aria-labelledby="cloud-ownership-title">
          <div className="cloud-ownership-intro">
            <ShieldCheck size={34} />
            <h2 id="cloud-ownership-title">Your data. Your intelligence. Your control.</h2>
            <p>
              Designed around your right to decide how your intelligence is built, used and
              improved.
            </p>
            <p className="cloud-ownership-note">
              These are design commitments. Production privacy, security and ownership controls
              require implementation and verification.
            </p>
          </div>
          <div className="cloud-ownership-details">
            {[
              {
                title: 'Your permission comes first',
                copy: 'Private data is not intended for unapproved public-model training. Choose what can be used for your own intelligence and pause future training.',
                Icon: LockKeyhole,
              },
              {
                title: 'Private by design',
                copy: 'Planned isolation of personal and organizational intelligence, with scoped permissions, private deployment options and auditable activity.',
                Icon: ShieldCheck,
              },
              {
                title: 'Keep control of your model',
                copy: 'Review candidate updates, manage approved versions and export compatible intelligence subject to model licensing and applicable agreements.',
                Icon: ClipboardCheck,
              },
            ].map(({ title, copy, Icon }) => (
              <article key={title}>
                <Icon size={24} />
                <div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="cloud-wrap cloud-footer">
        <div className="cloud-brand">
          <BrandLockup />
          <span>{brand.products.cloud}</span>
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
