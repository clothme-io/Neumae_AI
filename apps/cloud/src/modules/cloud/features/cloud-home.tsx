'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, FolderKanban, Settings, Users } from 'lucide-react';
import { Alert, Button, EmptyState, buttonClass } from '@neumae/ui';
import {
  activeExperience,
  resolveScope,
  usePreview,
  WorkspaceDirectory,
} from '@neumae/account/tenancy';
import { goals } from '../domain/goals';
import { projectIcons } from './project-icons';
import { ProjectCard } from './cloud-projects';
import { useCloudProjects } from './project-preview';

function ProjectSummary({ team }: { team: boolean }) {
  const { projects } = useCloudProjects();
  return (
    <section className="cloud-projects-panel" aria-labelledby="cloud-projects-heading">
      <div className="cloud-project-heading">
        <h2 id="cloud-projects-heading">{team ? 'Team projects' : 'Your projects'}</h2>
        <Link className={buttonClass('secondary')} href="/cloud/projects">
          View projects
        </Link>
      </div>
      {projects.length ? (
        <div className="cloud-project-grid">
          {projects.slice(0, 3).map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderKanban size={28} />}
          title="No projects yet"
          description="Create a temporary project draft to organize service plans."
        />
      )}
    </section>
  );
}

export function CloudHome() {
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
    />
  );
}

function CloudWorkspaceHome({
  workspaceName,
  workspaceId,
  team,
}: {
  workspaceName: string;
  workspaceId: string;
  team: boolean;
}) {
  const [advanced, setAdvanced] = useState(false);
  const base = '/workspaces/' + workspaceId;
  return (
    <div className="page-stack cloud-workspace-home">
      <div className="page-heading cloud-workspace-heading">
        <div>
          <p className="muted-copy">{workspaceName}</p>
          <h1>What would you like to do?</h1>
          <p className="lead">Build, train and deploy without the complexity.</p>
        </div>
        <Link className={buttonClass('secondary')} href={base + '/settings'}>
          <Settings size={16} aria-hidden="true" /> Workspace settings
        </Link>
      </div>
      <Alert title="Development preview">
        Explore configuration plans. No infrastructure is provisioned, no prices are quoted and no
        charges are incurred.
      </Alert>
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
            const Icon = projectIcons[goal.id];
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
      <ProjectSummary team={team} />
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
