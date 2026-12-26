'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  Award,
  BookOpen,
  Code2,
  Database,
  FlaskConical,
  FolderKanban,
  UsersRound,
  Cpu,
  GitPullRequest,
  CheckCircle2,
  Clock3,
  LayoutGrid,
  type LucideIcon,
} from 'lucide-react';
import { Badge, Card, EmptyState, buttonClass } from '@neumae/ui';
import { productName } from '@neumae/brand';
import type { ContributorDiscipline, ContributorProfile } from '@neumae/contracts';
import { useDatasets } from '@/modules/datasets/client';
import { resolveScope, usePreview } from '@neumae/account/tenancy';
import { tracks, levels } from '../../domain/contributors';
import { workspaceEligibility } from '../../domain/experiment-workspace';
import {
  recommendDatasets,
  recommendResearch,
  summarizeContributorWork,
  summarizeResearchWork,
} from '../../application/use-cases/contributor-dashboard';
import { useContributor } from '../contributor-programme/context';
import { useResearch } from '../research/context';
import { useProposals } from '../proposals/context';
import { useReleaseCandidates } from '../release-candidates/context';
import {
  PreviewNotice,
  ProgrammeLinks,
  SignInNotice,
  StatusBadge,
} from '../contributor-programme/shared';

const icons = { researcher: FlaskConical, engineer: Code2, 'data-contributor': Database };
const destinations: Record<
  ContributorDiscipline,
  { href: string; label: string; Icon: LucideIcon }
> = {
  researcher: { href: '/labs/research', label: 'Explore research projects', Icon: FlaskConical },
  engineer: { href: '/labs/research', label: 'Explore engineering projects', Icon: Code2 },
  'data-contributor': {
    href: '/labs/datasets/opportunities',
    label: 'Find data contribution opportunities',
    Icon: Database,
  },
};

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
  return <AdmittedDashboard key={profile.identityId} profile={profile} />;
}

function AdmittedDashboard({ profile }: { profile: ContributorProfile }) {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  const research = useResearch();
  const data = useDatasets();
  const proposals = useProposals();
  const release = useReleaseCandidates();
  const [discipline, setDiscipline] = useState<ContributorDiscipline>(profile.primary);
  const selectedTrack = profile.disciplines.includes(discipline) ? discipline : profile.primary;
  const track = tracks[selectedTrack];
  const PathIcon = icons[selectedTrack];
  const destination = destinations[selectedTrack];
  const recommendedResearch = recommendResearch(
    research.directory,
    research.mine,
    selectedTrack,
    research.canJoin,
  );
  const recommendedData = recommendDatasets(
    data.directory,
    (id) => !!data.detail(id)?.canContribute,
  );
  const work = summarizeContributorWork({
    projects: research.mine,
    contributions: data.contributions,
  });
  const projectViews = research.mine.map((project) => ({
    project,
    access: research.detail(project.id),
    request: research.request(project.id),
  }));
  const readyExperiment = projectViews.flatMap(
    ({ access }) =>
      access?.project.experiments
        .filter((experiment) => {
          const pinned = data.links(access.project.id, experiment.id).at(-1);
          return !workspaceEligibility(
            access.project,
            experiment,
            access.role,
            access.scope,
            research.actor,
            !pinned || pinned.usable,
          );
        })
        .map((experiment) => ({ projectId: access.project.id, experiment })) ?? [],
  )[0];
  const researchWork = summarizeResearchWork(
    projectViews.flatMap(({ access }) => access?.project.experiments ?? []),
    profile.identityId,
  );
  const level = levels.find((l) => l.level === profile.level);
  const noWorkspace = !selected || !research.actor.active;
  const recommendations =
    selectedTrack === 'data-contributor'
      ? recommendedData.slice(0, 3).map((dataset) => ({
          id: dataset.id,
          name: dataset.name,
          description: dataset.description,
          detail: dataset.language + ' · ' + dataset.category,
          href: '/labs/datasets/' + dataset.id,
        }))
      : recommendedResearch.slice(0, 3).map((project) => ({
          id: project.id,
          name: project.name,
          description: project.description,
          detail: project.category + ' · ' + project.baseline.capability,
          href: '/labs/research/' + project.id,
        }));

  return (
    <div className="page-stack contributor-page labs-dashboard">
      <header className="labs-dashboard-header">
        <div>
          <p className="eyebrow">{productName('labs')} / Contributor overview</p>
          <h1>Welcome, {profile.displayName.split(' ')[0]}.</h1>
          <p className="lead">Find meaningful work and improve intelligence with the community.</p>
          <div className="labs-member-badges">
            <Badge tone="success">{level?.label}</Badge>
            {profile.founding && <Badge tone="info">Founding Contributor</Badge>}
            {profile.maintainer && <Badge>Core Maintainer</Badge>}
          </div>
        </div>
        <div className="labs-context">
          <div className="labs-context-icon">
            <PathIcon size={24} strokeWidth={1.6} />
          </div>
          <div>
            <strong>{tracks[profile.primary].label}</strong>
            <span>{selected?.workspace.name ?? 'No active workspace'}</span>
          </div>
          <Link className={buttonClass('secondary')} href="/labs/contributors/profile">
            My profile
          </Link>
        </div>
      </header>
      {release.role && (
        <Link className="candidate-dashboard-link" href="/labs/releases">
          <span>
            <strong>Release management</strong>
            <small>
              {release.role === 'integration'
                ? 'Prepare integrated model candidates'
                : 'Review integrated evaluations'}
            </small>
          </span>
          <Badge>{release.records.length} candidates</Badge>
        </Link>
      )}
      <div className="labs-session-note">
        <span>Development preview</span>
        <p>
          Fictional workspace and contribution data. No live compute, inference or funded rewards.
        </p>
      </div>
      {noWorkspace ? (
        <EmptyState
          title="Choose a workspace to contribute"
          description="Select an authorized preview workspace before accessing your work."
          action={
            <Link className={buttonClass()} href="/workspaces">
              Choose workspace
            </Link>
          }
        />
      ) : (
        <>
          <section className="labs-work-metrics" aria-label="My work summary">
            <Metric
              icon={FolderKanban}
              label="Projects & requests"
              value={work.projects}
              href="/labs/research/mine"
            />
            {selectedTrack === 'data-contributor' ? (
              <>
                <Metric
                  icon={Database}
                  label="Data contributions"
                  value={work.contributions}
                  href="/labs/datasets/contributions"
                />
                <Metric
                  icon={CheckCircle2}
                  label="Approved data changes"
                  value={work.approved}
                  href="/labs/datasets/contributions"
                />
                <Metric
                  icon={Clock3}
                  label="Data in review"
                  value={work.inReview}
                  href="/labs/datasets/contributions"
                />
              </>
            ) : (
              <>
                <Metric
                  icon={FlaskConical}
                  label="My experiments"
                  value={researchWork.experiments}
                  href="/labs/research/mine"
                />
                <Metric
                  icon={CheckCircle2}
                  label="Validated experiments"
                  value={researchWork.validated}
                  href="/labs/research/mine"
                />
                <Metric
                  icon={Clock3}
                  label="Assigned experiment reviews"
                  value={researchWork.assignedReviews}
                  href="/labs/research/mine"
                />
              </>
            )}
          </section>

          {readyExperiment && selectedTrack !== 'data-contributor' && (
            <Card className="labs-resume-experiment">
              <div className="labs-path-icon">
                <FlaskConical size={24} aria-hidden="true" />
              </div>
              <div>
                <h2>{readyExperiment.experiment.title}</h2>
                <p className="muted-copy">An authorized local research walkthrough is ready.</p>
              </div>
              <Link
                className={buttonClass()}
                href={`/labs/research/${readyExperiment.projectId}/experiments/${readyExperiment.experiment.id}`}
              >
                Continue browser experiment
              </Link>
            </Card>
          )}
          <div className="labs-dashboard-grid">
            <div className="labs-dashboard-main">
              <section className="labs-dashboard-section">
                <div className="labs-section-heading">
                  <div>
                    <h2>Find your next contribution</h2>
                    <p>Opportunities based on your approved disciplines.</p>
                  </div>
                </div>
                {profile.disciplines.length > 1 && (
                  <div
                    className="labs-discipline-filter"
                    role="group"
                    aria-label="Contribution discipline"
                  >
                    {profile.disciplines.map((item) => (
                      <button
                        type="button"
                        className={buttonClass(selectedTrack === item ? 'primary' : 'secondary')}
                        aria-pressed={selectedTrack === item}
                        key={item}
                        onClick={() => setDiscipline(item)}
                      >
                        {tracks[item].label}
                      </button>
                    ))}
                  </div>
                )}
                <Card className="labs-path-card">
                  <div className="labs-path-intro">
                    <div className="labs-path-icon">
                      <PathIcon size={28} strokeWidth={1.55} />
                    </div>
                    <div>
                      <h3>{track.label} workspace</h3>
                      <p>{track.description}</p>
                    </div>
                  </div>
                  <div className="labs-path-footer">
                    <Link href={destination.href} className={buttonClass()}>
                      <destination.Icon size={16} /> {destination.label}
                    </Link>
                    {selectedTrack === 'data-contributor' && <span>No coding required.</span>}
                  </div>
                  <div className="labs-path-opportunities">
                    {track.opportunities.map((opportunity) => (
                      <div key={opportunity.name}>
                        <h4>{opportunity.name}</h4>
                        <p>{opportunity.description}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              </section>
              <section className="labs-dashboard-section">
                <div className="labs-section-heading">
                  <div>
                    <h2>
                      {selectedTrack === 'data-contributor'
                        ? 'Open datasets'
                        : 'Recommended projects'}
                    </h2>
                    <p>
                      {selectedTrack === 'data-contributor'
                        ? 'Datasets accepting examples from you in this context.'
                        : 'Active projects currently seeking your discipline.'}
                    </p>
                  </div>
                </div>
                <Card className="labs-dashboard-list">
                  {recommendations.length ? (
                    recommendations.map((item) => (
                      <Link href={item.href} className="labs-dashboard-list-row" key={item.id}>
                        <div className="labs-row-icon">
                          <PathIcon size={19} />
                        </div>
                        <div className="labs-list-copy">
                          <h3>{item.name}</h3>
                          <p>{item.description}</p>
                          <small>{item.detail}</small>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="labs-dashboard-empty">
                      <LayoutGrid size={22} />
                      <h3>No matching opportunities here yet</h3>
                      <p>Browse the directory or switch to another authorized workspace.</p>
                    </div>
                  )}
                  <div className="labs-list-footer">
                    <Link href={destination.href} className="text-link">
                      View directory
                    </Link>
                  </div>
                </Card>
              </section>
            </div>

            <aside className="labs-dashboard-side" aria-label="Contributor activity and resources">
              <section className="labs-dashboard-section">
                <div className="labs-section-heading">
                  <h2>My work</h2>
                  <Link className="text-link" href="/labs/research/mine">
                    View projects
                  </Link>
                </div>
                <Card className="labs-dashboard-list">
                  {research.mine.length ? (
                    projectViews.slice(0, 3).map(({ project, access, request }) => {
                      return (
                        <Link
                          className="labs-dashboard-list-row"
                          key={project.id}
                          href={'/labs/research/' + project.id}
                        >
                          <div className="labs-row-icon">
                            <FolderKanban size={18} />
                          </div>
                          <div className="labs-list-copy">
                            <h3>{project.name}</h3>
                            <small>
                              {access
                                ? project.status === 'active'
                                  ? 'Project access'
                                  : 'Archived project'
                                : request?.status === 'pending'
                                  ? 'Pending access'
                                  : 'Check access'}
                            </small>
                          </div>
                        </Link>
                      );
                    })
                  ) : (
                    <div className="labs-dashboard-empty">
                      <h3>No projects yet</h3>
                      <p>Find a project, request to join and follow its progress here.</p>
                    </div>
                  )}
                  <Link
                    className="labs-dashboard-list-row labs-side-action"
                    href="/labs/datasets/contributions"
                  >
                    <div className="labs-row-icon">
                      <Database size={18} />
                    </div>
                    <div className="labs-list-copy">
                      <h3>My data contributions</h3>
                      <small>
                        {work.contributions} {work.contributions === 1 ? 'record' : 'records'} ·{' '}
                        {work.needsAttention} requiring changes
                      </small>
                    </div>
                  </Link>
                  {proposals.assigned.length > 0 && (
                    <Link
                      className="labs-dashboard-list-row labs-side-action"
                      href="/labs/proposals/review"
                    >
                      <div className="labs-row-icon">
                        <GitPullRequest size={18} />
                      </div>
                      <div className="labs-list-copy">
                        <h3>Scientific review queue</h3>
                        <small>{proposals.assigned.length} proposal actions assigned</small>
                      </div>
                    </Link>
                  )}
                  {data.reviews.length > 0 && (
                    <Link
                      className="labs-dashboard-list-row labs-side-action"
                      href="/labs/datasets/review"
                    >
                      <div className="labs-row-icon">
                        <CheckCircle2 size={18} />
                      </div>
                      <div className="labs-list-copy">
                        <h3>Assigned reviews</h3>
                        <small>{data.reviews.length} assigned</small>
                      </div>
                    </Link>
                  )}
                </Card>
              </section>
              <section className="labs-dashboard-section">
                <h2>Contributor resources</h2>
                <Card className="labs-dashboard-list">
                  {[
                    {
                      Icon: BookOpen,
                      label: 'Model registry',
                      description: 'Versions and evaluation evidence',
                      href: '/labs/models',
                    },
                    {
                      Icon: UsersRound,
                      label: 'Contributor programme',
                      description: 'Membership and review',
                      href: '/contribute',
                    },
                    {
                      Icon: GitPullRequest,
                      label: 'Improvement proposals',
                      description:
                        proposals.mine.length +
                        ' authored · ' +
                        proposals.assigned.length +
                        ' assigned review actions',
                      href: '/labs/proposals',
                    },
                    { Icon: Cpu, label: 'Compute', description: 'No allocation assigned' },
                    {
                      Icon: Award,
                      label: 'Recognition & rewards',
                      description: 'No funded rewards connected',
                    },
                  ].map(({ Icon, label, description, href }) => {
                    const content = (
                      <>
                        <div className="labs-row-icon">
                          <Icon size={18} />
                        </div>
                        <div className="labs-list-copy">
                          <h3>{label}</h3>
                          <small>{description}</small>
                        </div>
                      </>
                    );
                    return href ? (
                      <Link className="labs-dashboard-list-row" href={href} key={label}>
                        {content}
                      </Link>
                    ) : (
                      <div
                        className="labs-dashboard-list-row labs-unavailable-resource"
                        key={label}
                      >
                        {content}
                      </div>
                    );
                  })}
                </Card>
              </section>
            </aside>
          </div>
        </>
      )}
      <p className="muted-copy">
        Contributor membership is independent of organization workspace roles. Data shown is limited
        to the current preview context.
      </p>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link className="labs-dashboard-metric" href={href}>
      <span>
        <Icon size={17} strokeWidth={1.65} /> {label}
      </span>
      <div>
        <strong>{value}</strong>
      </div>
    </Link>
  );
}
