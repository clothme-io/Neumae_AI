'use client';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Field, Select } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { useCloudProjects } from './project-preview';
import {
  environments,
  isEnvironment,
  projectHref,
  type Environment,
  type Project,
} from '../domain/projects';

export type OperationsContext = { projectId?: string; environment?: string; serviceId?: string };
export type OperationsSelection = {
  projects: readonly Project[];
  projectId: string;
  environment: Environment;
  serviceId: string;
};
export function OperationsScope({
  context,
  name,
  children,
}: {
  context: OperationsContext;
  name: 'observability' | 'pricing' | 'billing' | 'marketplace' | 'templates' | 'deployments';
  children: (selection: OperationsSelection) => ReactNode;
}) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  const project = projects.find((p) => p.id === context.projectId);
  const environment =
    context.environment && isEnvironment(context.environment) ? context.environment : 'Production';
  if (
    (context.projectId && !project) ||
    (context.environment && !isEnvironment(context.environment)) ||
    (context.serviceId &&
      !project?.services.some((s) => s.id === context.serviceId && s.environment === environment))
  )
    return (
      <div className="page-stack">
        <h1>Workspace selection unavailable</h1>
        <p className="lead">Choose a project and environment in the current workspace.</p>
        <Link href={'/cloud/' + name}>Back to {name}</Link>
      </div>
    );
  return (
    <Selection
      key={[
        state.identityId,
        scope.tenant.id,
        scope.workspace.id,
        context.projectId,
        environment,
        context.serviceId,
      ].join(':')}
      name={name}
      projects={projects}
      projectId={context.projectId ?? ''}
      environment={environment}
      serviceId={context.serviceId ?? ''}
    >
      {children}
    </Selection>
  );
}
// Prevent interaction with the server-rendered selectors before hydration.
const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
function Selection({
  children,
  name,
  ...initial
}: OperationsSelection & {
  name: 'observability' | 'pricing' | 'billing' | 'marketplace' | 'templates' | 'deployments';
  children: (selection: OperationsSelection) => ReactNode;
}) {
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const [projectId, setProject] = useState(initial.projectId);
  const [environment, setEnvironment] = useState(initial.environment);
  const project = initial.projects.find((p) => p.id === projectId);
  const [serviceId, setService] = useState(initial.serviceId);
  const services = project?.services.filter((s) => s.environment === environment) ?? [];
  return (
    <div className="page-stack">
      {project && (
        <Link href={projectHref(project.id, environment)} className="cloud-back-link">
          <ArrowLeft size={16} aria-hidden="true" /> Back to project
        </Link>
      )}
      <div className="page-heading">
        <div>
          <h1>
            {
              {
                observability: 'Observability',
                billing: 'Usage & billing',
                pricing: 'Pricing & cost explorer',
                marketplace: 'Provider marketplace',
                templates: 'Deployment templates',
                deployments: 'Deployments',
              }[name]
            }
          </h1>
          <p className="lead">
            {
              {
                observability: 'Understand how your services are running.',
                billing: 'Understand usage, budget preferences and billing.',
                pricing: 'Start with what you need and what you can spend.',
                marketplace: 'Find infrastructure that fits your workload and budget.',
                templates: 'Start with a ready-made configuration for your project.',
                deployments: 'Follow service configuration, deployment progress and activity.',
              }[name]
            }
          </p>
        </div>
      </div>
      <div className="cloud-ai-filters">
        <Field id="ops-project" label="Project">
          <Select
            id="ops-project"
            disabled={!ready}
            value={projectId}
            onChange={(e) => {
              setProject(e.target.value);
              setService('');
            }}
          >
            <option value="">
              {name === 'marketplace' || name === 'templates' ? 'Choose a project' : 'All projects'}
            </option>
            {initial.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="ops-environment" label="Environment">
          <Select
            id="ops-environment"
            disabled={!ready}
            value={environment}
            onChange={(e) => {
              if (isEnvironment(e.target.value)) {
                setEnvironment(e.target.value);
                setService('');
              }
            }}
          >
            {environments.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </Select>
        </Field>
        {project && name !== 'marketplace' && name !== 'templates' && (
          <Field id="ops-service" label="Service">
            <Select
              id="ops-service"
              disabled={!ready}
              value={serviceId}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">All services</option>
              {services.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      {children({ projects: initial.projects, projectId, environment, serviceId })}
    </div>
  );
}
