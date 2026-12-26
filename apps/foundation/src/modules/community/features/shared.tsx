import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  Cloud,
  MessageCircle,
  FlaskConical,
  UsersRound,
  Layers,
  Map,
  GitPullRequest,
  Home,
  Database,
  Package,
  Cpu,
  ClipboardCheck,
  ShieldCheck,
  Code2,
  type LucideIcon,
} from 'lucide-react';
import { brand, productName, siteHref } from '@neumae/brand';
import { Badge, Card } from '@neumae/ui';
import { BrandLockup } from '@neumae/account/chrome';
import { LandingActions, FooterAccountLinks } from '@neumae/account/chrome';
import { ThemeControl } from '@neumae/account/chrome';
import {
  flagship,
  isCommunitySectionAvailable,
  milestones,
  publicProjectHref,
  publicHomeHref,
  type PublicSection,
  type HomeSection,
} from '../domain/project';

const navItems = [
  ['Project', '/project'],
  ['Research', '/project/research'],
  ['Community', '/project/contributors'],
  ['Standards', '/project/standards'],
  ['Products', '/#products'],
] as const;

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="community-site">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="community-header">
        <div className="community-wrap community-header-inner">
          <BrandLockup />
          <nav aria-label="Public navigation">
            {navItems.map(([label, href]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="community-header-actions">
            <ThemeControl />
            <LandingActions community />
          </div>
        </div>
      </header>
      <main id="main-content" className="community-wrap community-main">
        {children}
      </main>
      <footer className="community-wrap community-footer">
        <BrandLockup />
        <p>{brand.community.tagline}</p>
        <div className="community-footer-links">
          <Link href="/project/standards">Project governance</Link>
          <Link href="/project/contribute">Contribution guide</Link>
          <FooterAccountLinks />
        </div>
      </footer>
    </div>
  );
}

type Tab = { label: string; section: PublicSection; Icon: LucideIcon };
const projectTabs: readonly Tab[] = [
  { label: 'Overview', section: 'overview', Icon: BookOpen },
  { label: 'Roadmap', section: 'roadmap', Icon: Map },
  { label: 'Improvements', section: 'improvements', Icon: GitPullRequest },
  { label: 'Research', section: 'research', Icon: FlaskConical },
  { label: 'Datasets', section: 'datasets', Icon: Database },
  { label: 'Contributors', section: 'contributors', Icon: UsersRound },
  { label: 'Releases', section: 'releases', Icon: Package },
  { label: 'Discussions', section: 'discussions', Icon: MessageCircle },
];
const homeTabs: readonly { label: string; section: HomeSection; Icon: LucideIcon }[] = [
  { label: 'Overview', section: 'overview', Icon: Home },
  { label: 'Models', section: 'models', Icon: Brain },
  { label: 'Roadmap', section: 'roadmap', Icon: Map },
  { label: 'Improvements', section: 'improvements', Icon: GitPullRequest },
  { label: 'Contributors', section: 'contributors', Icon: UsersRound },
  { label: 'Working groups', section: 'working-groups', Icon: Layers },
  { label: 'Discussions', section: 'discussions', Icon: MessageCircle },
];

export function PublicTabs(
  props: { home: true; section: HomeSection } | { home?: false; section: PublicSection },
) {
  return (
    <nav
      className="community-tabs"
      aria-label={props.home ? 'Community project navigation' : 'Model project navigation'}
    >
      {props.home
        ? homeTabs
            .filter(({ section }) => isCommunitySectionAvailable(section))
            .map(({ label, section, Icon }) => (
              <Link
                key={section}
                href={publicHomeHref(section)}
                scroll={false}
                aria-current={section === props.section ? 'page' : undefined}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </Link>
            ))
        : projectTabs
            .filter(({ section }) => isCommunitySectionAvailable(section))
            .map(({ label, section, Icon }) => (
              <Link
                key={section}
                href={publicProjectHref(section)}
                scroll={false}
                aria-current={section === props.section ? 'page' : undefined}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </Link>
            ))}
    </nav>
  );
}
export function Phase() {
  return (
    <span className="community-phase">
      <span aria-hidden="true" />
      {flagship.stage}
    </span>
  );
}
export function ProjectSymbol() {
  return (
    <div className="community-model-symbol">
      <Image className="brand-symbol" src={brand.assets.symbol} width={52} height={52} alt="" />
    </div>
  );
}

export function ArrowLink({
  href,
  children,
  externalArrow = false,
}: {
  href: string;
  children: ReactNode;
  externalArrow?: boolean;
}) {
  const Icon = externalArrow ? ArrowUpRight : ArrowRight;
  return (
    <Link className="community-arrow-link" href={href}>
      {children}
      <Icon size={16} aria-hidden="true" />
    </Link>
  );
}
export function ProjectPanel({
  title,
  Icon,
  link,
  children,
}: {
  title: string;
  Icon: LucideIcon;
  link?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <Card className="community-panel">
      <div className="community-panel-heading">
        <h2>
          <Icon size={18} aria-hidden="true" />
          {title}
        </h2>
        {link && (
          <ArrowLink href={link.href} externalArrow>
            {link.label}
          </ArrowLink>
        )}
      </div>
      {children}
    </Card>
  );
}
export function SidePanel({
  title,
  Icon,
  children,
  phase = false,
}: {
  title: string;
  Icon: LucideIcon;
  children: ReactNode;
  phase?: boolean;
}) {
  return (
    <Card className="community-side-panel">
      <div className="community-side-heading">
        <h2>
          <Icon size={19} aria-hidden="true" />
          {title}
        </h2>
        {phase && <Phase />}
      </div>
      {children}
    </Card>
  );
}

const milestoneIcons = {
  architecture: Cpu,
  data: Database,
  baseline: FlaskConical,
  evaluation: ClipboardCheck,
  release: Package,
};
export function Roadmap({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'community-milestone compact' : 'community-milestone'}>
      <div className="community-milestone-heading">
        <p>
          <Map size={16} aria-hidden="true" />
          Proposed first milestone
        </p>
        <Badge tone="info">Planned</Badge>
      </div>
      <h3>{flagship.milestone}</h3>
      <p>From model architecture and data to independently evaluated, authorized releases.</p>
      <ol className={compact ? 'community-pipeline' : 'community-roadmap-list'}>
        {milestones.map((step) => {
          const Icon = milestoneIcons[step.id];
          return (
            <li key={step.id}>
              <span className="community-step-icon">
                <Icon size={20} aria-hidden="true" />
              </span>
              <div>
                <strong>{step.name}</strong>
                {!compact && <p>{step.description}</p>}
              </div>
              {!compact && <Badge>Planned</Badge>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
export const workstreamIcons = {
  research: FlaskConical,
  engineering: Code2,
  data: Database,
  evaluation: ShieldCheck,
};
export function Ecosystem() {
  const products = [
    ['labs', FlaskConical],
    ['cloud', Cloud],
  ] as const;
  return (
    <section id="products" className="community-ecosystem" aria-label="Neumae ecosystem">
      <div>
        <h2>Neumae ecosystem</h2>
        <p>Research and infrastructure supporting community-developed intelligence.</p>
      </div>
      <div className="community-ecosystem-links">
        {products.map(([p, Icon]) => (
          <Link href={p === 'cloud' ? siteHref('cloud') : '/labs'} key={p}>
            <Icon size={18} aria-hidden="true" />
            {productName(p)}
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
