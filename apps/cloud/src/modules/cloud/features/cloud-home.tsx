'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Database,
  FolderKanban,
  FolderOpen,
  Radio,
  Rocket,
  Server,
  Settings,
  Users,
  Zap,
} from 'lucide-react';
import { Alert, Button, EmptyState, buttonClass } from '@neumae/ui';
import {
  activeExperience,
  resolveScope,
  usePreview,
  WorkspaceDirectory,
} from '@neumae/account/tenancy';
import { goals, type GoalId } from '../domain/goals';

const goalIcons = {
  train: BrainCircuit,
  serve: Radio,
  app: Rocket,
  database: Database,
  storage: FolderOpen,
  cache: Zap,
  monitor: Activity,
  server: Server,
} satisfies Record<GoalId, typeof Server>;

function ProjectEmpty({ team }: { team: boolean }) {
  return (
    <section className="cloud-projects-panel" aria-labelledby="cloud-projects-heading">
      <h2 id="cloud-projects-heading">{team ? 'Team projects' : 'Your projects'}</h2>
      <EmptyState
        icon={<FolderKanban size={28} />}
        title="No projects yet"
        description="Project creation will be available when the Cloud projects service is connected."
      />
    </section>
  );
}

export function CloudHome({ projectsOnly = false }: { projectsOnly?: boolean }) {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  if (!state.identityId || !selected || selected.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  return (
    <CloudWorkspaceHome
      key={state.identityId + ':' + selected.workspace.id}
      workspaceName={selected.workspace.name}
      workspaceId={selected.workspace.id}
      team={activeExperience(state) === 'team'}
      projectsOnly={projectsOnly}
    />
  );
}

function CloudWorkspaceHome({
  workspaceName,
  workspaceId,
  team,
  projectsOnly,
}: {
  workspaceName: string;
  workspaceId: string;
  team: boolean;
  projectsOnly: boolean;
}) {
  const [advanced, setAdvanced] = useState(false);
  const base = '/workspaces/' + workspaceId;
  return (
    <div className="page-stack cloud-workspace-home">
      <div className="page-heading cloud-workspace-heading">
        <div>
          <p className="muted-copy">{workspaceName}</p>
          <h1>{projectsOnly ? 'Projects' : 'What would you like to do?'}</h1>
          <p className="lead">
            {projectsOnly
              ? 'Keep your applications and services together.'
              : 'Build, train and deploy without the complexity.'}
          </p>
        </div>
        <Link className={buttonClass('secondary')} href={base + '/settings'}>
          <Settings size={16} aria-hidden="true" /> Workspace settings
        </Link>
      </div>
      <Alert title="Development preview">
        Explore configuration plans. No infrastructure is provisioned, no prices are quoted and no
        charges are incurred.
      </Alert>
      {!projectsOnly && (
        <section aria-label="Create a service" className="cloud-create-section">
          <div className="cloud-create-toolbar">
            <Button
              variant="ghost"
              aria-pressed={advanced}
              onClick={() => setAdvanced((value) => !value)}
            >
              {advanced ? 'Simple mode' : 'Advanced mode'}
            </Button>
          </div>
          <div className="cloud-goal-grid">
            {goals.map((goal) => {
              const Icon = goalIcons[goal.id];
              return (
                <Link
                  key={goal.id}
                  className="cloud-goal-card"
                  href={'/cloud/create/' + goal.id + (advanced ? '?mode=advanced' : '')}
                >
                  <div className="cloud-goal-icon">
                    <Icon size={25} strokeWidth={1.6} aria-hidden="true" />
                    <ArrowUpRight aria-hidden="true" size={16} />
                  </div>
                  <h2>{advanced ? goal.advanced : goal.title}</h2>
                  <p>{advanced ? goal.title : goal.description}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      <ProjectEmpty team={team} />
      {projectsOnly && (
        <Link className={buttonClass('secondary')} href="/cloud">
          Explore service plans
        </Link>
      )}
      {team && (
        <Link className="journey-link-card" href={base + '/members'}>
          <Users size={24} aria-hidden="true" />
          <h3>Manage team</h3>
          <p>Review members and workspace roles.</p>
        </Link>
      )}
    </div>
  );
}
