'use client';
import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Code2,
  Database,
  FlaskConical,
  Users,
  Cpu,
  GitPullRequest,
} from 'lucide-react';
import { Badge, Card, EmptyState, buttonClass } from '@neumae/ui';
import { brand, productName } from '@neumae/brand';
import { tracks, levels } from '../../domain/contributors';
import { useContributor } from '../contributor-programme/context';
import {
  PreviewNotice,
  ProgrammeLinks,
  SignInNotice,
  StatusBadge,
} from '../contributor-programme/shared';
const icons = { researcher: FlaskConical, engineer: Code2, 'data-contributor': Database };
export function ContributorDashboard() {
  const { scope, profile, applicant } = useContributor();
  if (!scope) return <SignInNotice />;
  if (!profile)
    return (
      <div className="page-stack">
        <ProgrammeLinks />
        <h1>Contributor dashboard</h1>
        <PreviewNotice />
        <EmptyState
          title={applicant ? 'Contributor access pending' : 'Join the contributor programme'}
          description={
            applicant
              ? 'Your application is separate from contributor membership. Check the status before accessing the admitted contributor experience.'
              : 'Apply to contribute research, engineering or data expertise.'
          }
          action={
            <Link
              className={buttonClass()}
              href={applicant ? '/labs/contributors/application' : '/contribute/apply'}
            >
              {applicant ? 'Track application' : 'Apply to contribute'}
            </Link>
          }
        />
        {applicant && (
          <div>
            <StatusBadge status={applicant.status} />
          </div>
        )}
      </div>
    );
  const primary = tracks[profile.primary];
  const Icon = icons[profile.primary];
  return (
    <div className="page-stack contributor-page">
      <ProgrammeLinks />
      <div className="page-heading">
        <div>
          <p className="eyebrow">{productName('labs')} · Contributor overview</p>
          <h1>Welcome, {profile.displayName.split(' ')[0]}</h1>
          <p className="lead">
            Your{' '}
            {profile.primary === 'data-contributor'
              ? 'data contribution'
              : profile.primary === 'researcher'
                ? 'research'
                : 'engineering'}{' '}
            workspace.
          </p>
        </div>
        <div className="contributor-badges">
          <Badge tone="success">{levels.find((l) => l.level === profile.level)?.label}</Badge>
          {profile.founding && <Badge tone="info">Founding Contributor</Badge>}
          {profile.maintainer && <Badge>Core Maintainer</Badge>}
        </div>
      </div>
      <PreviewNotice />
      <div className="journey-card">
        <Link
          className={buttonClass()}
          href={
            profile.primary === 'data-contributor'
              ? '/labs/datasets/opportunities'
              : '/labs/research'
          }
        >
          {profile.primary === 'data-contributor'
            ? 'Find data contribution opportunities'
            : 'Explore research projects'}{' '}
          <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="contributor-grid four">
        {[
          { name: 'Accepted contributions', value: '0' },
          { name: 'Open applications', value: '0' },
          { name: 'Compute allocated', value: 'Not assigned' },
          { name: 'Rewards approved', value: 'None' },
        ].map((m) => (
          <Card className="contributor-metric" key={m.name}>
            <p>{m.name}</p>
            <strong>{m.value}</strong>
          </Card>
        ))}
      </div>
      <Card className="contributor-profile-banner">
        <Icon size={32} />
        <div>
          <h2>{primary.label} profile</h2>
          <p>{profile.expertise}</p>
        </div>
        <Link className={buttonClass('secondary')} href="/labs/contributors/profile">
          My profile <ArrowUpRight size={16} />
        </Link>
      </Card>
      <section className="contributor-section">
        <h2>Explore opportunities</h2>
        <div className="contributor-grid three">
          {primary.opportunities.map((o) => (
            <Card key={o.name} className="contributor-track">
              <Icon size={24} />
              <h3>{o.name}</h3>
              <p>{o.description}</p>
              <span className="muted-copy">Planned · research services not connected</span>
            </Card>
          ))}
        </div>
      </section>
      <section className="contributor-section">
        <h2>Research and collaboration</h2>
        <div className="contributor-grid two">
          {[
            {
              icon: BookOpen,
              name: 'Models and evaluation',
              description: 'Explore fictional model cards and preview evaluations.',
              href: '/labs/models',
            },
            {
              icon: Users,
              name: 'Research projects',
              description: 'Discover and collaborate in browser-based research projects.',
              href: '/labs/research',
            },
            {
              icon: Database,
              name: 'Datasets',
              description:
                'Create knowledge, contribute examples and independently review datasets.',
              href: '/labs/datasets',
            },
            {
              icon: GitPullRequest,
              name: 'Improvement proposals',
              description: 'Reproducible proposal and review workflows are planned.',
            },
            {
              icon: Cpu,
              name: 'Compute',
              description: 'No allocation or live compute service is connected.',
            },
            {
              icon: Award,
              name: 'Contributor rewards',
              description: 'No funded awards or distribution are connected.',
            },
          ].map((o) => (
            <Card key={o.name} className="contributor-track">
              <o.icon size={22} />
              <h3>{o.name}</h3>
              <p>{o.description}</p>
              {o.href ? (
                <Link className="text-link" href={o.href}>
                  {o.href === '/labs/research'
                    ? 'Explore research projects'
                    : o.href === '/labs/datasets'
                      ? 'Explore datasets'
                      : 'Explore model registry'}
                </Link>
              ) : (
                <span className="muted-copy">Not available in this release</span>
              )}
            </Card>
          ))}
        </div>
      </section>
      <p className="muted-copy">
        {brand.name} contributor membership is independent of organization workspace roles.
      </p>
    </div>
  );
}
