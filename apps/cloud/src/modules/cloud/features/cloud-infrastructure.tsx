'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Server,
  Cpu,
  HardDrive,
  Rocket,
  Database,
  FolderOpen,
  Zap,
  MessagesSquare,
  Network,
  Globe,
  GitMerge,
  ShieldCheck,
  Box,
} from 'lucide-react';
import { Alert, Button, EmptyState, Field, Input, Select, buttonClass } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { useCloudProjects } from './project-preview';
import {
  infraCategories,
  infrastructureCatalog,
  infraDetailHref,
  infraHref,
  infraTitle,
  type InfraCategory,
} from '../domain/infra-plans';
import {
  environments,
  isEnvironment,
  projectHref,
  type Environment,
  type Project,
} from '../domain/projects';
import { projectIcons } from './project-icons';
import { findGoal } from '../domain/goals';

const catalogIcons = {
  virtual: Server,
  gpu: Cpu,
  'bare-metal': HardDrive,
  application: Rocket,
  database: Database,
  storage: FolderOpen,
  cache: Zap,
  messaging: MessagesSquare,
  network: Network,
  dns: Globe,
  'load-balancer': GitMerge,
  backups: ShieldCheck,
};
export function InfrastructureUnavailable() {
  return (
    <div className="page-stack">
      <h1>Infrastructure workspace unavailable</h1>
      <p className="lead">
        Select a project and environment in the current workspace. Preview plans clear on scope
        change or refresh.
      </p>
      <Link className={buttonClass('secondary')} href="/cloud/infrastructure">
        Back to infrastructure
      </Link>
    </div>
  );
}
export function CloudInfrastructure({
  projectId,
  environment,
}: {
  projectId?: string;
  environment?: string;
}) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  if (
    (projectId && !projects.some((p) => p.id === projectId)) ||
    (environment && !isEnvironment(environment))
  )
    return <InfrastructureUnavailable />;
  return (
    <Infrastructure
      key={state.identityId + ':' + scope.workspace.id + ':' + (projectId ?? '')}
      projects={projects}
      initialProject={projectId}
      initialEnvironment={environment}
    />
  );
}
function Infrastructure({
  projects,
  initialProject,
  initialEnvironment,
}: {
  projects: readonly Project[];
  initialProject?: string;
  initialEnvironment?: string;
}) {
  const [projectId, setProjectId] = useState(initialProject ?? '');
  const [env, setEnv] = useState<Environment>(
    initialEnvironment && isEnvironment(initialEnvironment) ? initialEnvironment : 'Production',
  );
  const [category, setCategory] = useState<InfraCategory>('All');
  const [search, setSearch] = useState('');
  const project = projects.find((p) => p.id === projectId);
  const items = infrastructureCatalog.filter(
    (item) =>
      (category === 'All' || item.category === category) &&
      (item.title + ' ' + item.description).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const services = projects.flatMap((item) =>
    projectId && item.id !== projectId
      ? []
      : item.services
          .filter((s) => s.environment === env && s.goal !== 'train' && s.goal !== 'serve')
          .map((service) => ({ project: item, service })),
  );
  return (
    <div className="page-stack cloud-infra-page">
      {project && (
        <Link className="cloud-back-link" href={projectHref(project.id, env)}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to project
        </Link>
      )}
      <div className="page-heading">
        <div>
          <h1>Infrastructure</h1>
          <p className="lead">Everything you need to bring your ideas to life.</p>
        </div>
      </div>
      <Alert title="Development preview">
        Create configuration plans, not resources. Provider capabilities, recommendations, prices
        and actual usage are not connected.
      </Alert>
      <div className="cloud-ai-filters">
        <Field id="infra-filter-project" label="Project">
          <Select
            id="infra-filter-project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="infra-filter-env" label="Environment">
          <Select
            id="infra-filter-env"
            value={env}
            onChange={(e) => {
              if (isEnvironment(e.target.value)) setEnv(e.target.value);
            }}
          >
            {environments.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </Select>
        </Field>
      </div>
      <section className="cloud-projects-panel" aria-labelledby="infra-catalog">
        <h2 id="infra-catalog">What would you like to build?</h2>
        <Input
          aria-label="Find a cloud service"
          placeholder="Find a cloud service"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="cloud-project-tabs" role="group" aria-label="Infrastructure categories">
          {infraCategories.map((item) => (
            <Button
              key={item}
              variant={item === category ? 'secondary' : 'ghost'}
              aria-pressed={item === category}
              onClick={() => setCategory(item)}
            >
              {item}
            </Button>
          ))}
        </div>
        {items.length ? (
          <div className="cloud-goal-grid">
            {items.map((item) => {
              const Icon = catalogIcons[item.id as keyof typeof catalogIcons] ?? Box;
              const href = item.kind
                ? infraHref(item.kind, projectId, env)
                : item.legacyGoal
                  ? '/cloud/create/' +
                    item.legacyGoal +
                    (projectId
                      ? '?project=' + encodeURIComponent(projectId) + '&environment=' + env
                      : '')
                  : undefined;
              const content = (
                <>
                  <div className="cloud-goal-icon">
                    <Icon size={26} strokeWidth={1.6} aria-hidden="true" />
                    {href && <ArrowUpRight size={16} aria-hidden="true" />}
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  {!href && <p className="muted-copy">Planned</p>}
                </>
              );
              return href ? (
                <Link className="cloud-goal-card" key={item.id} href={href}>
                  {content}
                </Link>
              ) : (
                <div className="cloud-infra-planned" key={item.id}>
                  {content}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No matching services"
            description="Try another category or search term."
          />
        )}
      </section>
      <section className="cloud-projects-panel" aria-labelledby="infra-services">
        <h2 id="infra-services">Your infrastructure</h2>
        {services.length ? (
          <div className="cloud-project-grid">
            {services.map(({ project: item, service }) => {
              const Icon = projectIcons[service.goal];
              return (
                <Link
                  className="cloud-goal-card"
                  key={item.id + ':' + service.id}
                  href={infraDetailHref(item.id, service.id)}
                >
                  <div className="cloud-goal-icon">
                    <Icon size={25} aria-hidden="true" />
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </div>
                  <h3>{service.name}</h3>
                  <p>
                    {service.infraPlan
                      ? infraTitle(service.infraPlan.kind)
                      : findGoal(service.goal)?.title}{' '}
                    · {item.name}
                  </p>
                  <p>
                    {service.state === 'example'
                      ? 'Illustrative service'
                      : 'Plan saved · not deployed'}
                  </p>
                </Link>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<Server size={30} />}
            title="No infrastructure plans yet"
            description="Add a service plan in a project and environment."
          />
        )}
      </section>
      {!projects.length && (
        <Link className={buttonClass('secondary')} href="/cloud/projects">
          Create a project first
        </Link>
      )}
    </div>
  );
}
