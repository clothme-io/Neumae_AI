'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BrainCircuit, Radio, NotebookPen, RefreshCw, ArrowLeft } from 'lucide-react';
import { Alert, EmptyState, Field, Select, buttonClass } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { useCloudProjects } from './project-preview';
import { aiDetailHref, aiHref } from '../domain/ai-plans';
import {
  environments,
  isEnvironment,
  projectHref,
  type Environment,
  type Project,
} from '../domain/projects';

export function CloudAI({ projectId, environment }: { projectId?: string; environment?: string }) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  if (
    (projectId && !projects.some((project) => project.id === projectId)) ||
    (environment && !isEnvironment(environment))
  )
    return <UnavailableAI />;
  return (
    <AIWorkspace
      key={state.identityId + ':' + scope.workspace.id + ':' + (projectId ?? '')}
      projects={projects}
      initialProject={projectId}
      initialEnvironment={environment}
    />
  );
}
export function UnavailableAI() {
  return (
    <div className="page-stack">
      <h1>AI workspace unavailable</h1>
      <p className="lead">
        Choose a project in the current workspace. Preview plans are temporary and reset when the
        workspace or session changes.
      </p>
      <Link className={buttonClass('secondary')} href="/cloud/ai">
        Back to AI workspace
      </Link>
    </div>
  );
}
function AIWorkspace({
  projects,
  initialProject,
  initialEnvironment,
}: {
  projects: readonly Project[];
  initialProject?: string;
  initialEnvironment?: string;
}) {
  const [projectId, setProjectId] = useState(initialProject ?? '');
  const [environment, setEnvironment] = useState<Environment>(
    initialEnvironment && isEnvironment(initialEnvironment) ? initialEnvironment : 'Production',
  );
  const project = projects.find((item) => item.id === projectId);
  const visible = projects.flatMap((item) =>
    projectId && item.id !== projectId
      ? []
      : item.services
          .filter(
            (service) =>
              (service.goal === 'train' || service.goal === 'serve') &&
              service.environment === environment,
          )
          .map((service) => ({ project: item, service })),
  );
  return (
    <div className="page-stack cloud-ai-page">
      {project && (
        <Link href={projectHref(project.id, environment)} className="cloud-back-link">
          <ArrowLeft size={16} aria-hidden="true" /> Back to project
        </Link>
      )}
      <div className="page-heading">
        <div>
          <h1>Artificial intelligence</h1>
          <p className="lead">Build, train and run your own intelligence.</p>
        </div>
      </div>
      <Alert title="Development preview">
        Private Cloud plans only. No models, datasets, resources, prices or endpoints are connected.
      </Alert>
      <div className="cloud-ai-filters">
        <Field id="ai-project-filter" label="Project">
          <Select
            id="ai-project-filter"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
          >
            <option value="">All projects</option>
            {projects.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="ai-environment-filter" label="Environment">
          <Select
            id="ai-environment-filter"
            value={environment}
            onChange={(event) => {
              if (isEnvironment(event.target.value)) setEnvironment(event.target.value);
            }}
          >
            {environments.map((env) => (
              <option key={env}>{env}</option>
            ))}
          </Select>
        </Field>
      </div>
      <section className="cloud-goal-grid" aria-label="AI capabilities">
        <Link className="cloud-goal-card" href={aiHref('train', projectId, environment)}>
          <div className="cloud-goal-icon">
            <BrainCircuit size={26} strokeWidth={1.6} aria-hidden="true" />
            <ArrowUpRight size={16} aria-hidden="true" />
          </div>
          <h2>Train a model</h2>
          <p>Customize an existing AI model with your own data.</p>
        </Link>
        <Link className="cloud-goal-card" href={aiHref('serve', projectId, environment)}>
          <div className="cloud-goal-icon">
            <Radio size={26} strokeWidth={1.6} aria-hidden="true" />
            <ArrowUpRight size={16} aria-hidden="true" />
          </div>
          <h2>Serve a model</h2>
          <p>Make a model available to your applications.</p>
        </Link>
        <div className="cloud-ai-planned">
          <NotebookPen size={26} strokeWidth={1.6} aria-hidden="true" />
          <h2>Research workspace</h2>
          <p>Planned for NC-UX-C.05.</p>
        </div>
        <div className="cloud-ai-planned">
          <RefreshCw size={26} strokeWidth={1.6} aria-hidden="true" />
          <h2>Continuous learning</h2>
          <p>Planned for NC-UX-C.06.</p>
        </div>
      </section>
      <section className="cloud-projects-panel" aria-labelledby="ai-plans-heading">
        <h2 id="ai-plans-heading">Your models and plans</h2>
        {visible.length ? (
          <div className="cloud-project-grid">
            {visible.map(({ project: item, service }) => (
              <Link
                className="cloud-goal-card"
                key={item.id + ':' + service.id}
                href={aiDetailHref(item.id, service.id)}
              >
                <div className="cloud-goal-icon">
                  {service.goal === 'train' ? (
                    <BrainCircuit size={25} aria-hidden="true" />
                  ) : (
                    <Radio size={25} aria-hidden="true" />
                  )}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </div>
                <h3>{service.name}</h3>
                <p>
                  {item.name} · {service.environment}
                </p>
                <p>
                  {service.state === 'example'
                    ? 'Illustrative service'
                    : 'Plan saved · not deployed'}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<BrainCircuit size={30} />}
            title="No model plans yet"
            description="Create a training or serving plan to organize your AI work."
          />
        )}
      </section>
      <section className="cloud-example-link">
        <div>
          <h2>Explore a training dashboard</h2>
          <p className="muted-copy">Learn how progress, evaluation and checkpoints could appear.</p>
        </div>
        <Link href="/cloud/ai/example" className={buttonClass('secondary')}>
          Open example training run <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </section>
      {!projects.length && (
        <Link href="/cloud/projects" className={buttonClass('secondary')}>
          Create a project first
        </Link>
      )}
    </div>
  );
}
