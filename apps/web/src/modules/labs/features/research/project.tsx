'use client';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  FlaskConical,
  UsersRound,
} from 'lucide-react';
import { Button, Badge, Card, EmptyState, Progress, buttonClass } from '@neumae/ui';
import type { ResearchSummary } from '@neumae/contracts';
import type { ResearchDetail } from '../../application/ports/research-repository';
import { admitted, disciplineNames, roleNames } from '../../domain/research';
import { useResearch } from './context';
import {
  ActivityPanel,
  DiscussionsPanel,
  DocumentsPanel,
  SettingsPanel,
  TasksPanel,
  TeamPanel,
  nameOf,
} from './collaboration';
import { ExperimentPanel, ExperimentsPanel } from './experiments';
import {
  BackToProjects,
  FeedbackNotice,
  ProjectBadges,
  projectPath,
  ResearchNotice,
  researchPath,
  useFeedback,
} from './shared';
const sections = [
  'Overview',
  'Experiments',
  'Tasks',
  'Team',
  'Discussions',
  'Documents',
  'Activity',
  'Settings',
] as const;
export function ResearchProjectView({
  id,
  section = 'overview',
  experimentId,
}: {
  id: string;
  section?: string;
  experimentId?: string;
}) {
  const { directory, detail } = useResearch();
  const p = directory.find((p) => p.id === id);
  const internal = detail(id);
  if (
    !p ||
    !sections.some((s) => s.toLowerCase() === section) ||
    (!internal && section !== 'overview')
  )
    return (
      <div className="page-stack">
        <h1>Research project unavailable</h1>
        <EmptyState
          title="Project access required"
          description="The project may not exist, or it is not accessible from this identity and active workspace. Private project details are not disclosed."
          action={<BackToProjects />}
        />
      </div>
    );
  if (!internal) return <PublicProject p={p} />;
  const base = projectPath(id);
  if (section === 'experiments' && experimentId) {
    return (
      <div className="page-stack research-page research-experiment-page">
        <ExperimentPanel key={experimentId} detail={internal} id={experimentId} />
      </div>
    );
  }
  return (
    <div className="page-stack research-page">
      <Link className="text-link research-inline" href={researchPath}>
        <ArrowLeft size={16} /> Research projects
      </Link>
      <div className="page-heading">
        <div>
          <ProjectBadges p={p} />
          <h1>{p.name}</h1>
          <p className="lead">{p.description}</p>
        </div>
        <Badge tone="info">{roleNames[internal.role]}</Badge>
      </div>
      <ResearchNotice />
      <div className="research-context">
        <span>
          Project owner: <strong>{internal.project.owner.label}</strong>
        </span>
        <span>
          Baseline:{' '}
          <strong>
            {p.baseline.label} · v{p.baseline.version}
          </strong>
        </span>
        <span>Project-scoped access</span>
      </div>
      <nav className="research-tabs" aria-label="Project navigation">
        {sections.map((s) => {
          const active = s.toLowerCase() === section;
          return (
            <Link
              aria-current={active ? 'page' : undefined}
              key={s}
              className={active ? 'research-tab active' : 'research-tab'}
              href={s === 'Overview' ? base : base + '/' + s.toLowerCase()}
            >
              {s}
            </Link>
          );
        })}
      </nav>
      {section === 'overview' && <Overview detail={internal} />}
      {section === 'experiments' && <ExperimentsPanel detail={internal} />}
      {section === 'tasks' && <TasksPanel detail={internal} />}
      {section === 'team' && <TeamPanel detail={internal} />}
      {section === 'discussions' && <DiscussionsPanel detail={internal} />}
      {section === 'documents' && <DocumentsPanel detail={internal} />}
      {section === 'activity' && <ActivityPanel detail={internal} />}
      {section === 'settings' && <SettingsPanel detail={internal} />}
    </div>
  );
}
function PublicProject({ p }: { p: ResearchSummary }) {
  const { actor, request, dispatch, canJoin } = useResearch();
  const { feedback, report } = useFeedback();
  const pending = request(p.id);
  const scope = actor.active;
  return (
    <div className="page-stack research-page">
      <Link className="research-inline text-link" href={researchPath}>
        <ArrowLeft size={16} /> Research projects
      </Link>
      <div>
        <ProjectBadges p={p} />
        <h1>{p.name}</h1>
        <p className="lead">{p.description}</p>
      </div>
      <ResearchNotice />
      <Card className="research-form-card">
        <h2>Project details</h2>
        <dl className="contributor-details">
          <div>
            <dt>Baseline model</dt>
            <dd>
              {p.baseline.label} · v{p.baseline.version}
            </dd>
          </div>
          <div>
            <dt>Seeking</dt>
            <dd>{p.disciplines.map((d) => disciplineNames[d]).join(', ')}</dd>
          </div>
        </dl>
        <p>
          Only discovery metadata is shown. Internal research records, tasks, discussions, team and
          evidence require explicit project membership in an eligible workspace.
        </p>
      </Card>
      <Card className="research-form-card">
        <h2>Collaborate with this project</h2>
        {!actor.identityId ? (
          <Link className={buttonClass()} href="/sign-in">
            Sign in to demo
          </Link>
        ) : !admitted(actor) ? (
          <Link href="/contribute" className={buttonClass()}>
            Apply to contribute
          </Link>
        ) : p.status === 'archived' ? (
          <p>This project is archived.</p>
        ) : scope && pending?.kind === 'invitation' ? (
          <>
            <p>You have a project invitation for {roleNames[pending.role]}.</p>
            <div className="research-inline">
              <Button
                onClick={() =>
                  report(
                    dispatch({ type: 'respond-invitation', projectId: p.id, scope, accept: true }),
                  )
                }
              >
                Accept invitation
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  report(
                    dispatch({ type: 'respond-invitation', projectId: p.id, scope, accept: false }),
                  )
                }
              >
                Decline invitation
              </Button>
            </div>
          </>
        ) : pending ? (
          <Badge tone="info">Join request pending</Badge>
        ) : scope && canJoin(p.id) ? (
          <Button onClick={() => report(dispatch({ type: 'join', projectId: p.id, scope }))}>
            Request to join
          </Button>
        ) : (
          <p>Switch to a personal or the owning research workspace to request access.</p>
        )}
        <FeedbackNotice feedback={feedback} />
      </Card>
    </div>
  );
}
function Overview({ detail }: { detail: ResearchDetail }) {
  const { project: p } = detail;
  const completed = p.tasks.filter((t) => t.status === 'Done').length;
  const base = projectPath(p.id);
  const metrics = [
    {
      label: 'Experiments',
      value: p.experiments.length,
      Icon: FlaskConical,
      href: base + '/experiments',
    },
    {
      label: 'Tasks done',
      value: completed + ' / ' + p.tasks.length,
      Icon: ClipboardList,
      href: base + '/tasks',
    },
    { label: 'Team members', value: p.members.length, Icon: UsersRound, href: base + '/team' },
    { label: 'Documents', value: p.documents.length, Icon: BookOpen, href: base + '/documents' },
  ];
  return (
    <div className="page-stack">
      <div className="contributor-grid four">
        {metrics.map(({ label, value, Icon, href }) => (
          <Card key={label} className="research-metric">
            <div className="research-inline">
              <Icon size={18} />
              <span>{label}</span>
            </div>
            <strong>{value}</strong>
            <Link className="text-link" href={href}>
              View <ArrowUpRight size={13} />
            </Link>
          </Card>
        ))}
      </div>
      <div className="research-overview">
        <div className="page-stack">
          <Card className="research-form-card">
            <h2>Research objective</h2>
            <p className="research-body">{p.objectives}</p>
            <h3>Hypothesis</h3>
            <p className="research-body">{p.hypothesis}</p>
            <h3>Evaluation criteria</h3>
            <p className="research-body">{p.evaluation}</p>
          </Card>
          <Card className="research-form-card">
            <h2>Experiment activity</h2>
            {p.experiments.length ? (
              p.experiments.map((e) => (
                <div className="research-list-row" key={e.id}>
                  <div className="research-fill">
                    <Link className="text-link" href={base + '/experiments/' + e.id}>
                      {e.title}
                    </Link>
                    <p className="muted-copy">{nameOf(p, e.author)}</p>
                  </div>
                  <Badge>{e.stage}</Badge>
                </div>
              ))
            ) : (
              <p className="muted-copy">No experiments recorded.</p>
            )}
            <Link className={buttonClass('secondary')} href={base + '/experiments'}>
              View experiments
            </Link>
          </Card>
        </div>
        <div className="page-stack">
          <Card className="research-form-card">
            <h2>Task progress</h2>
            <Progress
              value={p.tasks.length ? (100 * completed) / p.tasks.length : 0}
              label="Completed tasks"
            />
            <p className="muted-copy">
              {completed} of {p.tasks.length} tasks completed.
            </p>
            <Link className={buttonClass('secondary')} href={base + '/tasks'}>
              Task board
            </Link>
          </Card>
          <Card className="research-form-card">
            <h2>Team</h2>
            {p.members.map((m) => (
              <div key={m.identityId} className="research-list-row">
                <div className="research-avatar" aria-hidden="true">
                  {m.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </div>
                <div>
                  <strong>{m.name}</strong>
                  <p className="muted-copy">{roleNames[m.role]}</p>
                </div>
              </div>
            ))}
            <Link className={buttonClass('secondary')} href={base + '/team'}>
              View team
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
