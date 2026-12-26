'use client';
import Link from 'next/link';
import { ArrowUpRight, Database, FlaskConical, Box, Users } from 'lucide-react';
import { Alert, Card, EmptyState, buttonClass } from '@neumae/ui';
import { productName } from '@neumae/brand';
import { activeExperience, resolveScope, usePreview } from '@neumae/account/tenancy';
import { useContributor } from '../contributor-programme/context';
import { ContributorDashboard } from './dashboard';
import { useReleaseCandidates } from '../release-candidates/context';

export function LabsHome() {
  const { state } = usePreview();
  const { profile, applicant } = useContributor();
  const release = useReleaseCandidates();
  const path = activeExperience(state);
  const selected = resolveScope(state, state.active);
  if (!state.identityId)
    return (
      <EmptyState
        title={productName('labs')}
        description="Explore models or sign in to begin your research journey."
        action={
          <Link className={buttonClass()} href="/sign-in">
            Log in
          </Link>
        }
      />
    );
  if (release.role === 'release-review')
    return (
      <div className="page-stack">
        <header className="page-heading">
          <div>
            <p className="eyebrow">{productName('labs')}</p>
            <h1>Release decision preview</h1>
            <p className="lead">
              Review fictional integrated candidate dossiers independently of development and
              scientific evaluation.
            </p>
          </div>
        </header>
        <Alert title="Illustrative role only">
          No committee appointment or real release authority is granted.
        </Alert>
        <Card className="journey-card">
          <h2>Review queue</h2>
          <p>
            {release.records.filter((c) => c.stage === 'Awaiting release review').length} candidate
            awaiting review.
          </p>
          <Link className={buttonClass()} href="/labs/releases">
            Open release management
          </Link>
        </Card>
      </div>
    );
  if (profile && path !== 'academic') return <ContributorDashboard />;
  const academic = path === 'academic';
  const track =
    path === 'researcher' || path === 'engineer' || path === 'data-contributor' ? path : undefined;
  const title = academic
    ? 'Academic research'
    : track === 'data-contributor'
      ? 'Data contribution'
      : track === 'engineer'
        ? 'Engineering'
        : track === 'researcher'
          ? 'Research'
          : 'Explore Labs';
  const links = [
    {
      Icon: Database,
      title: 'Explore datasets',
      description: 'Explore datasets and the Knowledge Studio.',
      href: '/labs/datasets',
    },
    {
      Icon: FlaskConical,
      title: 'Research projects',
      description: 'Discover research and evaluation projects.',
      href: '/labs/research',
    },
    {
      Icon: Box,
      title: 'Model registry',
      description: 'Explore model cards and evaluation evidence.',
      href: '/labs/models',
    },
  ];
  const first = track === 'data-contributor' ? links : [links[1], links[2], links[0]];
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{productName('labs')}</p>
          <h1>{title}</h1>
          <p className="lead">{selected?.workspace.name ?? 'Choose your research experience'}</p>
        </div>
      </div>
      <Alert title="Development preview">
        No actual model compute, programme admission or private data processing occurs.
      </Alert>
      {academic ? (
        <Card className="journey-card">
          <Users size={24} />
          <h2>Institutional workspace</h2>
          <p className="muted-copy">
            Manage the institution&apos;s fictional workspace and explore research. Contributor
            grants are separate from institution ownership.
          </p>
          {selected && (
            <Link
              className={buttonClass('secondary')}
              href={'/workspaces/' + selected.workspace.id}
            >
              Manage workspace
            </Link>
          )}
        </Card>
      ) : (
        <Card className="journey-card">
          <h2>{applicant ? 'Your contributor application' : 'Become a founding contributor'}</h2>
          <p className="muted-copy">
            {applicant
              ? 'Follow your application status. Admission is independently reviewed.'
              : 'Apply with your expertise. An account alone does not grant contributor access.'}
          </p>
          <Link
            className={buttonClass()}
            href={
              applicant
                ? '/labs/contributors/application'
                : '/contribute/apply' + (track ? '?track=' + track : '')
            }
          >
            {applicant ? 'Track application' : 'Start contributor application'}{' '}
            <ArrowUpRight size={16} />
          </Link>
        </Card>
      )}
      <section>
        <h2 className="journey-section-heading">
          Explore {academic ? 'research' : title.toLowerCase()}
        </h2>
        <div className="journey-grid">
          {first.map(({ Icon, title, description, href }) => (
            <Link className="journey-link-card" key={href} href={href}>
              <Icon size={24} />
              <h3>
                {title} <ArrowUpRight size={15} />
              </h3>
              <p>{description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
