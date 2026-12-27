'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Circle, FolderKanban, Plus, Search } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Select,
  TextField,
  buttonClass,
} from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { useCloudProjects } from './project-preview';
import { StackTopology } from './stack-topology';
import {
  environments,
  exampleUsage,
  isEnvironment,
  projectHref,
  projectTypes,
  servicesIn,
  type Environment,
  type Project,
  type ProjectType,
  type Service,
} from '../domain/projects';
import { findGoal, goals } from '../domain/goals';
import { validBudget } from '../domain/goals';
import { projectIcons } from './project-icons';
import { aiHref, aiDetailHref, isAIKind } from '../domain/ai-plans';
import { operationsHref } from '../domain/observability';
import { infraHref, infraDetailHref, infraTitle } from '../domain/infra-plans';

export function CloudProjects() {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  return (
    <ProjectDirectory
      key={state.identityId + ':' + scope.workspace.id}
      workspaceName={scope.workspace.name}
    />
  );
}
function ProjectDirectory({ workspaceName }: { workspaceName: string }) {
  const { projects, createProject, openExample } = useCloudProjects();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('100.00');
  const [type, setType] = useState<ProjectType>('Empty project');
  const [submitted, setSubmitted] = useState(false);
  const visible = projects.filter((project) =>
    project.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  function create(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const id = createProject(name, type, budget);
    if (id) router.push(projectHref(id));
  }
  return (
    <div className="page-stack cloud-project-page">
      <div className="page-heading">
        <div>
          <p className="muted-copy">{workspaceName}</p>
          <h1>Projects</h1>
          <p className="lead">Everything you’re building, in one place.</p>
        </div>
        {!creating && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" /> Create a project
          </Button>
        )}
      </div>
      <Alert title="Development preview">
        Projects and plans are temporary, not deployed resources. No charges are incurred. Drafts
        reset on refresh or workspace changes.
      </Alert>
      {creating ? (
        <Card className="cloud-project-form">
          <h2>Create a project</h2>
          <form className="cloud-project-form" onSubmit={create} noValidate>
            <TextField
              id="project-name"
              label="Project name"
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Customer Assistant"
              error={submitted && !name.trim() ? 'Enter a project name.' : undefined}
            />
            <Field
              id="project-type"
              label="What would you like to build?"
              hint="Project type is a planning preference; it does not install services."
            >
              <Select
                id="project-type"
                value={type}
                onChange={(event) => {
                  const selected = projectTypes.find((option) => option === event.target.value);
                  if (selected) setType(selected);
                }}
                aria-describedby="project-type-hint"
              >
                {projectTypes.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </Select>
            </Field>
            <TextField
              id="project-budget"
              label="Monthly budget (USD)"
              inputMode="decimal"
              required
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              error={
                submitted && !validBudget(budget)
                  ? 'Enter a positive USD amount with at most two decimal places.'
                  : undefined
              }
              hint="Budget preference only. This does not authorize charges or enforce a limit."
            />
            <div className="cloud-plan-actions">
              <Button type="button" variant="secondary" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button type="submit">Create project draft</Button>
            </div>
          </form>
        </Card>
      ) : (
        <>
          {projects.length > 0 && (
            <div className="cloud-project-search">
              <Search size={18} aria-hidden="true" />
              <Input
                aria-label="Search projects"
                placeholder="Search projects"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          )}
          {visible.length > 0 ? (
            <div className="cloud-project-grid">
              {visible.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<FolderKanban size={30} />}
              title={projects.length ? 'No matching projects' : 'No projects yet'}
              description={
                projects.length
                  ? 'Try a different project name.'
                  : 'Create a project to organize your applications and service plans.'
              }
            />
          )}
          {!projects.some((project) => project.example) && (
            <section className="cloud-example-link">
              <div>
                <h2>Explore an example project</h2>
                <p className="muted-copy">
                  See how an AI application, database, cache and monitoring could work together.
                </p>
              </div>
              <Button variant="secondary" onClick={() => router.push(projectHref(openExample()))}>
                Open example project <ArrowUpRight size={16} aria-hidden="true" />
              </Button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
export function ProjectCard({ project }: { project: Project }) {
  return (
    <Link className="cloud-goal-card cloud-project-card" href={projectHref(project.id)}>
      <div className="cloud-goal-icon">
        <FolderKanban size={27} strokeWidth={1.6} aria-hidden="true" />
        <ArrowUpRight size={16} aria-hidden="true" />
      </div>
      <h3>{project.name}</h3>
      <p>{project.type}</p>
      <div className="cloud-project-icons">
        {project.services.slice(0, 5).map((service) => {
          const Icon = projectIcons[service.goal];
          return <Icon key={service.id} size={18} aria-hidden="true" />;
        })}
      </div>
      <div className="cloud-project-card-meta">
        <span>
          {project.services.length} {project.services.length === 1 ? 'service' : 'services'}
        </span>
        <span>{project.example ? 'Illustrative example' : 'Draft'}</span>
      </div>
    </Link>
  );
}
export function CloudProjectDetail({
  projectId,
  initialEnvironment,
}: {
  projectId: string;
  initialEnvironment?: string;
}) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  const project = projects.find((item) => item.id === projectId);
  if (!project)
    return (
      <div className="page-stack">
        <h1>Project unavailable</h1>
        <p className="lead">
          This project is not in the current workspace preview. Drafts are temporary and do not
          survive a refresh.
        </p>
        <Link className={buttonClass('secondary')} href="/cloud/projects">
          Back to projects
        </Link>
      </div>
    );
  return (
    <ProjectWorkspace
      key={state.identityId + ':' + scope.workspace.id + ':' + projectId}
      project={project}
      initialEnvironment={initialEnvironment}
    />
  );
}
const views = ['Visual', 'Services', 'Activity'] as const;
type View = (typeof views)[number];
function ProjectWorkspace({
  project,
  initialEnvironment,
}: {
  project: Project;
  initialEnvironment?: string;
}) {
  const [environment, setEnvironment] = useState<Environment>(
    initialEnvironment && isEnvironment(initialEnvironment) ? initialEnvironment : 'Production',
  );
  const [view, setView] = useState<View>('Visual');
  const [selectedId, setSelectedId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const services = servicesIn(project, environment);
  const stacks = project.stackDrafts?.filter((s) => s.environment === environment) ?? [];
  const selected = services.find((service) => service.id === selectedId);
  function changeEnvironment(value: string) {
    if (!isEnvironment(value)) return;
    setEnvironment(value);
    setSelectedId(undefined);
    setAdding(false);
  }
  function inspect(id: string) {
    setSelectedId(id);
  }
  const sampleCents = exampleUsage(services);
  const status = project.example ? 'Illustrative example' : 'Project draft';
  return (
    <div className="page-stack cloud-project-page">
      <Link className="cloud-back-link" href="/cloud/projects">
        <ArrowLeft size={16} aria-hidden="true" /> Back to projects
      </Link>
      <div className="page-heading">
        <div>
          <p className="muted-copy">{status}</p>
          <h1>{project.name}</h1>
          <p className="lead">{project.type}</p>
        </div>
        <div className="cloud-ai-project-actions">
          <Link
            className={buttonClass('secondary')}
            href={operationsHref('billing', project.id, environment)}
          >
            Usage & billing
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={operationsHref('observability', project.id, environment)}
          >
            Observability
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={operationsHref('pricing', project.id, environment)}
          >
            Pricing
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={infraHref(undefined, project.id, environment)}
          >
            Infrastructure
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={aiHref(undefined, project.id, environment)}
          >
            AI workspace
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={operationsHref('marketplace', project.id, environment)}
          >
            Marketplace
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={operationsHref('templates', project.id, environment)}
          >
            Templates
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={operationsHref('deployments', project.id, environment)}
          >
            Deployments
          </Link>
          <Button aria-expanded={adding} onClick={() => setAdding(!adding)}>
            <Plus size={16} aria-hidden="true" /> Add service
          </Button>
        </div>
      </div>
      <Alert title="Project preview">
        {project.example
          ? 'Example services, dependencies and usage are fictional. '
          : 'Service plans are not live infrastructure. '}
        No deployment, credentials or charges are authorized.
      </Alert>
      <div className="cloud-project-controls">
        <Field id="project-environment" label="Environment">
          <Select
            id="project-environment"
            value={environment}
            onChange={(event) => changeEnvironment(event.target.value)}
          >
            {environments.map((env) => (
              <option key={env}>{env}</option>
            ))}
          </Select>
        </Field>
      </div>
      <dl className="cloud-project-metrics">
        <div>
          <dt>Services and plans</dt>
          <dd>{services.length}</dd>
        </div>
        <div>
          <dt>{sampleCents ? 'Illustrative usage' : 'Actual usage'}</dt>
          <dd>{sampleCents ? '$' + (sampleCents / 100).toFixed(2) : 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Monthly budget preference</dt>
          <dd>${project.budget}</dd>
        </div>
      </dl>
      {adding && (
        <section className="cloud-project-add" aria-labelledby="add-service-heading">
          <h2 id="add-service-heading">What would you like to add?</h2>
          <div className="cloud-project-grid">
            {goals.map((goal) => {
              const Icon = projectIcons[goal.id];
              return (
                <Link
                  className="cloud-goal-card"
                  key={goal.id}
                  href={
                    isAIKind(goal.id)
                      ? aiHref(goal.id, project.id, environment)
                      : '/cloud/create/' +
                        goal.id +
                        '?project=' +
                        encodeURIComponent(project.id) +
                        '&environment=' +
                        environment
                  }
                >
                  <Icon size={23} aria-hidden="true" />
                  <h3>{goal.title}</h3>
                  <p>{goal.description}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      <div className="cloud-project-tabs" role="group" aria-label="Project view">
        {views.map((item) => (
          <Button
            key={item}
            variant={view === item ? 'secondary' : 'ghost'}
            aria-pressed={view === item}
            onClick={() => setView(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      {view !== 'Activity' && stacks.length > 0 && (
        <section className="page-stack" aria-label="Stack blueprints">
          <h2>Stack blueprints</h2>
          {stacks.map((stack) => (
            <Card key={stack.id} className="cloud-service-detail">
              <h3>{stack.preferences.name}</h3>
              <p>
                {stack.nodes.length} components · {stack.preferences.provider} ·{' '}
                {stack.preferences.region}
              </p>
              <p className="muted-copy">Blueprint only · not deployed · {stack.recipeVersion}</p>
              <dl className="cloud-plan-summary">
                <div>
                  <dt>Budget preference</dt>
                  <dd>{stack.preferences.monthlyBudget} USD/month</dd>
                </div>
                <div>
                  <dt>Selected markup</dt>
                  <dd>{stack.preferences.markupPreference}%</dd>
                </div>
                <div>
                  <dt>Template default markup</dt>
                  <dd>{stack.defaultMarkup}%</dd>
                </div>
                <div>
                  <dt>Reliability preference</dt>
                  <dd>{stack.preferences.reliability}</dd>
                </div>
              </dl>
              <details className="cloud-service-detail">
                <summary>View blueprint topology and update coverage</summary>
                <p>{stack.maintenanceScope}</p>
                <StackTopology nodes={stack.nodes} />
              </details>
            </Card>
          ))}
        </section>
      )}
      {view === 'Activity' ? (
        <section aria-label="Project activity" className="cloud-project-activity">
          {project.events
            .filter((event) => !event.environment || event.environment === environment)
            .map((event, index) => (
              <div key={index}>
                <Circle size={12} aria-hidden="true" />
                <span>{event.description}</span>
              </div>
            ))}
        </section>
      ) : services.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={30} />}
          title={'No services in ' + environment.toLowerCase()}
          description="Add a service plan to start organizing this environment."
          action={<Button onClick={() => setAdding(true)}>Add your first service</Button>}
        />
      ) : view === 'Visual' ? (
        <Topology services={services} selectedId={selectedId} inspect={inspect} />
      ) : (
        <section className="cloud-project-service-list" aria-label="Services">
          {services.map((service) => (
            <ServiceButton
              key={service.id}
              service={service}
              active={selectedId === service.id}
              inspect={inspect}
            />
          ))}
        </section>
      )}
      {selected && view !== 'Activity' && (
        <>
          <ServiceDetail key={selected.id} service={selected} services={services} />
          {isAIKind(selected.goal) ? (
            <Link className={buttonClass('secondary')} href={aiDetailHref(project.id, selected.id)}>
              Open AI plan
            </Link>
          ) : (
            <Link
              className={buttonClass('secondary')}
              href={infraDetailHref(project.id, selected.id)}
            >
              Open infrastructure plan
            </Link>
          )}
        </>
      )}
    </div>
  );
}
function ServiceButton({
  service,
  active,
  inspect,
}: {
  service: Service;
  active: boolean;
  inspect: (id: string) => void;
}) {
  const Icon = projectIcons[service.goal];
  return (
    <button
      type="button"
      className="cloud-service-node"
      aria-pressed={active}
      onClick={() => inspect(service.id)}
    >
      <Icon size={22} aria-hidden="true" />
      <span>
        <strong>{service.name}</strong>
        <small>{service.state === 'example' ? 'Example service' : 'Plan only'}</small>
      </span>
      <ArrowUpRight size={15} aria-hidden="true" />
    </button>
  );
}
function Topology({
  services,
  selectedId,
  inspect,
}: {
  services: readonly Service[];
  selectedId?: string;
  inspect: (id: string) => void;
}) {
  const sample = services.filter((service) => service.state === 'example');
  const drafts = services.filter((service) => service.state === 'planned');
  return (
    <section aria-label="Visual service topology" className="cloud-topology">
      {sample.length > 0 && (
        <div className="cloud-topology-example">
          <div className="cloud-topology-graph">
            <svg
              viewBox="0 0 600 300"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="cloud-topology-lines"
            >
              <path
                d="M300 65 V100 H100 V123 M300 100 V123 M300 100 H500 V123 M300 185 V245"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            {sample.map((service) => (
              <div key={service.id} className={'cloud-node-position cloud-node-' + service.id}>
                <ServiceButton
                  service={service}
                  active={selectedId === service.id}
                  inspect={inspect}
                />
              </div>
            ))}
          </div>
          <ul className="cloud-dependency-list" aria-label="Example dependencies">
            {sample
              .filter((service) => service.dependencies.length)
              .map((service) => (
                <li key={service.id}>
                  {service.name} connects to{' '}
                  {service.dependencies
                    .map((id) => sample.find((item) => item.id === id)?.name)
                    .filter(Boolean)
                    .join(', ')}
                  .
                </li>
              ))}
          </ul>
        </div>
      )}
      {drafts.length > 0 && (
        <div className="cloud-project-service-list">
          <h3>Unconnected service plans</h3>
          {drafts.map((service) => (
            <ServiceButton
              key={service.id}
              service={service}
              active={selectedId === service.id}
              inspect={inspect}
            />
          ))}
        </div>
      )}
    </section>
  );
}
function ServiceDetail({ service, services }: { service: Service; services: readonly Service[] }) {
  const [tab, setTab] = useState('Overview');
  const tabs = [
    'Overview',
    'Usage',
    ...(['database', 'storage', 'volume', 'backups'].includes(service.goal) ? ['Backups'] : []),
    'Settings',
  ];
  const goal = findGoal(service.goal);
  return (
    <Card className="cloud-service-detail">
      <div>
        <h2>{service.name}</h2>
        <p className="muted-copy">
          {service.environment} ·{' '}
          {service.state === 'example' ? 'Illustrative example' : 'Configuration plan'}
        </p>
      </div>
      <div className="cloud-project-tabs" role="group" aria-label="Service details">
        {tabs.map((item) => (
          <Button
            key={item}
            variant={tab === item ? 'secondary' : 'ghost'}
            aria-pressed={item === tab}
            onClick={() => setTab(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      {tab === 'Overview' ? (
        <>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Service type</dt>
              <dd>{service.infraPlan ? infraTitle(service.infraPlan.kind) : goal?.title}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{service.state === 'example' ? 'Illustrative only' : 'Not deployed'}</dd>
            </div>
            <div>
              <dt>Dependencies</dt>
              <dd>
                {service.dependencies
                  .map((id) => services.find((item) => item.id === id)?.name)
                  .filter(Boolean)
                  .join(', ') || 'None configured'}
              </dd>
            </div>
            {service.templateOrigin && (
              <div>
                <dt>Template recipe</dt>
                <dd>
                  {service.templateOrigin.id} · {service.templateOrigin.version}
                </dd>
              </div>
            )}
          </dl>
          <p className="muted-copy">
            Connections and credentials become available only after verified provisioning.
          </p>
        </>
      ) : tab === 'Usage' ? (
        <>
          <h3>
            {service.exampleCents !== undefined
              ? '$' + (service.exampleCents / 100).toFixed(2) + ' illustrative usage'
              : 'Usage unavailable'}
          </h3>
          <p className="muted-copy">No actual metering or invoice is connected.</p>
        </>
      ) : tab === 'Backups' ? (
        <>
          <h3>Backups unavailable</h3>
          <p className="muted-copy">
            Backup and restore controls require an authorized live service.
          </p>
        </>
      ) : (
        <dl className="cloud-plan-summary">
          <div>
            <dt>Environment</dt>
            <dd>{service.environment}</dd>
          </div>
          <div>
            <dt>Provider preference</dt>
            <dd>{service.infraPlan?.provider ?? service.draft?.provider ?? 'Not selected'}</dd>
          </div>
          <div>
            <dt>Region preference</dt>
            <dd>
              {service.infraPlan?.region ??
                service.aiPlan?.region ??
                service.draft?.region ??
                'Not selected'}
            </dd>
          </div>
          <div>
            <dt>Budget preference</dt>
            <dd>
              {service.infraPlan
                ? '$' + service.infraPlan.budget + ' USD'
                : service.aiPlan
                  ? '$' + service.aiPlan.budget + ' USD'
                  : service.draft
                    ? '$' + service.draft.budget + ' USD'
                    : 'Not configured'}
            </dd>
          </div>
        </dl>
      )}
    </Card>
  );
}
