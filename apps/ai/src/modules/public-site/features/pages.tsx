import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  BrainCircuit,
  CheckCircle2,
  Code2,
  Database,
  FlaskConical,
  GitPullRequest,
  Layers3,
  Server,
  Users,
  Award,
} from 'lucide-react';
import { buttonClass } from '@neumae/ui';
import { ecosystem } from '@/components/chrome';
import { ComputeTargets, SharedSuccessProgramme } from '@/modules/shared-success';

const contributionPaths = [
  {
    title: 'Research & training',
    description: 'Investigate architectures, test hypotheses and develop training methodologies.',
    href: '/workspace/research',
    Icon: FlaskConical,
  },
  {
    title: 'Engineering & systems',
    description: 'Improve efficiency, model tooling, systems and open development infrastructure.',
    href: '/workspace/models',
    Icon: Code2,
  },
  {
    title: 'Data & knowledge',
    description: 'Contribute expertise, annotate multimodal data and improve dataset quality.',
    href: '/workspace/datasets',
    Icon: Database,
  },
  {
    title: 'Evaluation & scientific review',
    description: 'Reproduce results, identify regressions and independently assess evidence.',
    href: '/workspace/evaluation',
    Icon: CheckCircle2,
  },
] as const;
const stages = [
  {
    title: 'Research',
    description: 'Investigate an idea in a shared workspace.',
    href: '/workspace/research',
    Icon: FlaskConical,
  },
  {
    title: 'Experiment',
    description: 'Train, evaluate and document reproducible evidence.',
    href: '/workspace/experiments',
    Icon: BrainCircuit,
  },
  {
    title: 'Propose',
    description: 'Submit a transparent, technically supported improvement.',
    href: '/workspace/proposals',
    Icon: GitPullRequest,
  },
  {
    title: 'Review',
    description: 'Independent reproduction and scientific assessment.',
    href: '/workspace/review',
    Icon: CheckCircle2,
  },
  {
    title: 'Integrate & release',
    description: 'Validate compatibility and publish approved artifacts.',
    href: '/workspace/releases',
    Icon: Layers3,
  },
] as const;
const support = [
  {
    title: 'Funded rewards & bounties',
    description:
      'Independently validated improvements, with terms and budgets approved in advance.',
    href: '/workspace/rewards/bounties',
    Icon: Award,
  },
  {
    title: 'Grants & fellowships',
    description: 'Support independent researchers, students, universities and laboratories.',
    href: '/workspace/rewards/grants',
    Icon: FlaskConical,
  },
  {
    title: 'Founding contributors',
    description: 'Historical recognition for those helping establish the project.',
    href: '/workspace/contributors',
    Icon: Users,
  },
  {
    title: 'Recognition & career development',
    description: 'Attribution, reputation and progression based on demonstrable contributions.',
    href: '/workspace/rewards/contributions',
    Icon: BookOpen,
  },
] as const;
function SectionHeading({
  label,
  title,
  href,
  link,
}: {
  label: string;
  title: string;
  href?: string;
  link?: string;
}) {
  return (
    <div className="ai-section-heading">
      <div>
        <p className="ai-eyebrow">{label}</p>
        <h2>{title}</h2>
      </div>
      {href && (
        <Link className="ai-text-link" href={href}>
          {link} <ArrowRight size={16} aria-hidden />
        </Link>
      )}
    </div>
  );
}
function ContributionPaths() {
  return (
    <div className="ai-contribution-grid">
      {contributionPaths.map(({ title, description, Icon, href }) => (
        <Link className="ai-contribution-item" key={title} href={href}>
          <Icon size={26} strokeWidth={1.4} aria-hidden />
          <h3>{title}</h3>
          <p>{description}</p>
          <span>
            Explore environment <ArrowRight size={15} aria-hidden />
          </span>
        </Link>
      ))}
    </div>
  );
}
function DevelopmentStages() {
  return (
    <div className="ai-stages">
      {stages.map(({ title, description, Icon, href }) => (
        <Link href={href} key={title}>
          <Icon size={24} strokeWidth={1.5} aria-hidden />
          <h3>{title}</h3>
          <p>{description}</p>
          <ArrowRight size={16} aria-hidden />
        </Link>
      ))}
    </div>
  );
}
function Support() {
  return (
    <div className="ai-support-grid">
      <ComputeTargets />
      <div className="ai-support-list">
        {support.map(({ title, description, Icon, href }) => (
          <Link key={title} href={href}>
            <Icon size={23} strokeWidth={1.5} aria-hidden />
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <ArrowRight size={16} aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <main id="main">
      <section className="ai-hero" aria-labelledby="hero-title">
        <div className="ai-orbit" aria-hidden="true">
          <span />
          <span />
          <span />
          <i />
          <b />
        </div>
        <div className="ai-hero-inner">
          <p className="ai-eyebrow">Open-source. Open-development. Open-weight.</p>
          <h1 id="hero-title">
            Intelligence built
            <br />
            by the world,
            <br />
            <span>for the world.</span>
          </h1>
          <p className="ai-lead">
            Developing frontier AI through open research, shared computing infrastructure, and the
            collective work of contributors worldwide.
          </p>
          <div className="ai-actions">
            <Link href="/contribute" className={buttonClass('primary', 'lg')}>
              Become a contributor <ArrowRight size={17} />
            </Link>
            <Link href="/models" className={buttonClass('secondary', 'lg')}>
              Explore models
            </Link>
          </div>
          <p className="ai-small ai-attribution">
            A <a href={ecosystem.foundation}>Neumae Foundation</a> initiative.
          </p>
        </div>
      </section>
      <section className="ai-editorial-section" id="models">
        <div className="ai-editorial-inner">
          <SectionHeading
            label="Model development"
            title="Building in the open."
            href="/models"
            link="Explore model registry"
          />
          <div className="ai-model-feature">
            <Box size={40} strokeWidth={1.2} aria-hidden />
            <div>
              <h3>Frontier model development</h3>
              <p>
                Open research across architectures, modalities and training methods, with
                transparent evidence and contributor review.
              </p>
            </div>
            <Link href="/workspace/models" className="ai-text-link">
              Development hub <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
      </section>
      <section className="ai-editorial-section" id="development">
        <div className="ai-editorial-inner">
          <SectionHeading
            label="Open development"
            title="From an idea to a shared improvement."
            href="/docs"
            link="Development process"
          />
          <p className="ai-section-intro">
            Access shared research environments, examine model weights, train improvements and
            submit reproducible findings for scientific review.
          </p>
          <DevelopmentStages />
          <div className="ai-inline-note">
            <Server size={21} aria-hidden />
            <p>
              Research is designed to happen in hosted workspaces. Contributors do not need to
              download an entire frontier model to participate.
            </p>
            <Link href="/workspace" className="ai-text-link">
              Explore the workspace <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
      <section className="ai-editorial-section" id="contribute">
        <div className="ai-editorial-inner">
          <SectionHeading
            label="Ways to contribute"
            title="Everyone has something to contribute."
            href="/contribute"
            link="Explore contribution"
          />
          <p className="ai-section-intro">
            You do not need to be employed by Neumae or affiliated with an institution. Contribute
            through the work you know best.
          </p>
          <ContributionPaths />
        </div>
      </section>
      <section className="ai-editorial-section ai-soft-section" id="shared-success">
        <div className="ai-editorial-inner">
          <SectionHeading
            label="Shared Success Programme"
            title="Contributors share in our success."
            href="/shared-success"
            link="Explore the programme"
          />
          <SharedSuccessProgramme cloudUrl={ecosystem.cloud} />
        </div>
      </section>
      <section className="ai-editorial-section" id="support">
        <div className="ai-editorial-inner">
          <SectionHeading
            label="Contributor programme"
            title="Great research deserves support."
            href="/workspace/rewards"
            link="Rewards & recognition"
          />
          <p className="ai-section-intro">
            Shared Success is one part of contributor support. Funded research awards remain
            separate and do not depend on future profits.
          </p>
          <Support />
        </div>
      </section>
      <section className="ai-editorial-section" id="governance">
        <div className="ai-editorial-inner">
          <SectionHeading
            label="Scientific development"
            title="Evidence before acceptance."
            href="/workspace/review"
            link="Scientific review"
          />
          <p className="ai-section-intro">
            Ideas are developed through open proposals, reproducible evidence, independent peer
            review and governed integration. Scientific acceptance and release publication are
            separate decisions.
          </p>
          <DevelopmentStages />
        </div>
      </section>
      <section className="ai-editorial-section ai-final">
        <div className="ai-editorial-inner">
          <h2>Help build the next generation of intelligence.</h2>
          <p>Bring your knowledge, curiosity and expertise to the work we are building together.</p>
          <Link href="/contribute" className={buttonClass('primary', 'lg')}>
            Become a contributor <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </main>
  );
}

export function PublicModels() {
  return (
    <main id="main" className="ai-public-page">
      <p className="ai-eyebrow">Open model registry</p>
      <h1>Models</h1>
      <p className="ai-lead">
        Discover transparent model cards, architectures, evaluation evidence and open-weight
        releases as they become available.
      </p>
      <div className="ai-empty">
        <Box size={36} strokeWidth={1.3} />
        <h2>No published models yet</h2>
        <p>
          The project is in development. This registry does not present synthetic checkpoints or
          unannounced model names as published releases.
        </p>
        <Link className={buttonClass('primary')} href="/workspace/models">
          Explore development preview <ArrowRight size={16} />
        </Link>
      </div>
      <div className="ai-inline-note">
        <BookOpen />
        <p>
          Publication requires independent review, verification, licensing and regression gates.
        </p>
        <Link className="ai-text-link" href="/docs">
          Development standards <ArrowRight size={15} />
        </Link>
      </div>
    </main>
  );
}

export function ContributePage() {
  return (
    <main id="main" className="ai-public-page">
      <p className="ai-eyebrow">Open to contributors</p>
      <h1>Build intelligence with us.</h1>
      <p className="ai-lead">
        Researchers, engineers, students and people with domain expertise can develop, improve and
        evaluate models together.
      </p>
      <div className="ai-actions">
        <Link href="/register" className={buttonClass('primary', 'lg')}>
          Start contributor onboarding <ArrowRight size={16} />
        </Link>
        <Link href="/workspace" className={buttonClass('secondary', 'lg')}>
          Explore workspace
        </Link>
      </div>
      <section className="ai-public-subsection">
        <h2>Choose how to contribute</h2>
        <ContributionPaths />
      </section>
      <section className="ai-public-subsection">
        <h2>Research support</h2>
        <Support />
      </section>
      <section className="ai-public-subsection">
        <h2>Participate in shared success</h2>
        <p className="ai-section-intro">
          Eligible independent contributors share 5% of positive annual approved commercial-group
          EDS, according to verified weighted contribution points.
        </p>
        <Link href="/shared-success" className="ai-text-link">
          Understand the programme <ArrowRight size={16} />
        </Link>
      </section>
    </main>
  );
}
export function SharedSuccessPage() {
  return (
    <main id="main" className="ai-public-page">
      <p className="ai-eyebrow">Contributor programme</p>
      <h1>Shared Success</h1>
      <p className="ai-lead">
        The people who help build intelligence should have the opportunity to participate in the
        value they create together.
      </p>
      <SharedSuccessProgramme cloudUrl={ecosystem.cloud} />
    </main>
  );
}
export function DocumentationPage() {
  return (
    <main id="main" className="ai-public-page">
      <p className="ai-eyebrow">Contributor guide</p>
      <h1>Documentation</h1>
      <p className="ai-lead">
        Explore how open development, research, evaluation, review and contributor recognition fit
        together.
      </p>
      <section className="ai-public-subsection">
        <h2>Development lifecycle</h2>
        <DevelopmentStages />
      </section>
      <section className="ai-public-subsection">
        <h2>Research environment</h2>
        <div className="ai-doc-list">
          <Link href="/workspace/training">
            Training configurations and reproducibility <ArrowRight size={17} />
          </Link>
          <Link href="/workspace/datasets">
            Dataset provenance and quality <ArrowRight size={17} />
          </Link>
          <Link href="/workspace/compute">
            Compute allocations and isolated runtimes <ArrowRight size={17} />
          </Link>
          <Link href="/shared-success">
            Contributor rewards and Shared Success <ArrowRight size={17} />
          </Link>
          <a href={ecosystem.foundation}>
            Foundation governance <ArrowUpRight size={17} />
          </a>
        </div>
      </section>
      <p className="ai-small">
        Development preview. Research execution, admission, publication and financial operations are
        not enabled.
      </p>
      <Link href="/workspace" className={buttonClass('secondary')}>
        Explore workspace <ArrowRight size={16} />
      </Link>
    </main>
  );
}
export function LoginPage({ register = false }: { register?: boolean }) {
  return (
    <main id="main" className="ai-auth">
      <div className="ai-auth-panel">
        <h1>{register ? 'Become a contributor' : 'Welcome to Neumae AI'}</h1>
        <p>
          {register
            ? 'Contribute to the development of open frontier intelligence.'
            : 'Continue to your contributor workspace.'}
        </p>
        <div className="ai-policy-note">
          Identity integration is not enabled in this development build. No credentials are
          collected and preview access does not create an account or grant contributor privileges.
        </div>
        <Link href="/workspace" className={buttonClass('primary', 'lg')}>
          Explore workspace preview <ArrowRight size={16} />
        </Link>
        <p>
          {register ? 'Already a contributor? ' : 'New to Neumae AI? '}
          <Link className="ai-text-link" href={register ? '/login' : '/contribute'}>
            {register ? 'Log in' : 'Learn how to contribute'}
          </Link>
        </p>
        <Link href="/" className="ai-text-link">
          <ArrowDown className="ai-back-arrow" size={15} /> Return to Neumae AI
        </Link>
      </div>
    </main>
  );
}
