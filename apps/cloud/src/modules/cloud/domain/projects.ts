import { buildStackBlueprint, type StackBlueprint, type StackPreferences } from './stack-builder';
import {
  infraGoal,
  isResourcePlan,
  validInfraPlan,
  type InfraPlan,
  type ServiceGoal,
} from './infra-plans';
import { validAIPlan, type AIPlan } from './ai-plans';
import { findGoal, validBudget, type Draft, type GoalId } from './goals';

export const environments = ['Production', 'Development', 'Staging'] as const;
export type Environment = (typeof environments)[number];
export const projectTypes = [
  'Empty project',
  'AI application',
  'Website or web application',
  'Private Living Model',
] as const;
export type ProjectType = (typeof projectTypes)[number];
export type Service = {
  id: string;
  name: string;
  goal: ServiceGoal;
  environment: Environment;
  state: 'planned' | 'example';
  draft?: Draft;
  aiPlan?: AIPlan;
  infraPlan?: InfraPlan;
  exampleCents?: number;
  templateOrigin?: {
    id: string;
    version: string;
    instanceId: string;
    defaultMarkup?: string;
    maintenanceScope?: string;
  };
  dependencies: readonly string[];
};
export const budgetThresholds = ['50', '80', '100'] as const;
export type BudgetThreshold = (typeof budgetThresholds)[number];
export type SavedStack = StackBlueprint & { id: string; environment: Environment };
export type Project = {
  id: string;
  name: string;
  type: ProjectType;
  budget: string;
  budgetAlertThreshold?: BudgetThreshold;
  services: readonly Service[];
  stackDrafts?: readonly SavedStack[];
  events: readonly { description: string; environment?: Environment }[];
  example: boolean;
};
export function isEnvironment(value: string): value is Environment {
  return environments.some((environment) => environment === value);
}
export function newProject(
  id: string,
  name: string,
  type: ProjectType,
  budget: string,
): Project | undefined {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80 || !validBudget(budget) || !projectTypes.includes(type))
    return;
  return {
    id,
    name: trimmed,
    type,
    budget,
    services: [],
    events: [{ description: 'Project draft created' }],
    example: false,
  };
}
export function addPlan(
  project: Project,
  id: string,
  goal: GoalId,
  environment: Environment,
  draft: Draft,
): Project {
  const definition = findGoal(goal);
  if (
    !definition ||
    !isEnvironment(environment) ||
    project.services.some((service) => service.id === id)
  )
    return project;
  const service: Service = {
    id,
    name: definition.title,
    goal,
    environment,
    state: 'planned',
    draft: { ...draft },
    dependencies: [],
  };
  return {
    ...project,
    services: [...project.services, service],
    events: [{ description: definition.title + ' plan saved', environment }, ...project.events],
  };
}
export function addAIPlan(
  project: Project,
  id: string,
  environment: Environment,
  plan: AIPlan,
): Project {
  if (
    !validAIPlan(plan) ||
    !isEnvironment(environment) ||
    project.services.some((service) => service.id === id)
  )
    return project;
  const name = plan.name.trim();
  return {
    ...project,
    services: [
      ...project.services,
      {
        id,
        name,
        goal: plan.kind,
        environment,
        state: 'planned',
        aiPlan: { ...plan, name },
        dependencies: [],
      },
    ],
    events: [
      {
        description:
          name + (plan.kind === 'train' ? ' training plan saved' : ' serving plan saved'),
        environment,
      },
      ...project.events,
    ],
  };
}
export function addInfraPlan(
  project: Project,
  id: string,
  environment: Environment,
  plan: InfraPlan,
): Project {
  if (
    !validInfraPlan(plan) ||
    !isEnvironment(environment) ||
    project.services.some((service) => service.id === id)
  )
    return project;
  const name = plan.name.trim();
  return {
    ...project,
    services: [
      ...project.services,
      {
        id,
        name,
        goal: infraGoal(plan.kind),
        environment,
        state: 'planned',
        infraPlan: isResourcePlan(plan)
          ? { ...plan, name, settings: { ...plan.settings } }
          : { ...plan, name },
        dependencies: [],
      },
    ],
    events: [{ description: name + ' infrastructure plan saved', environment }, ...project.events],
  };
}
export function addStackDraft(
  project: Project,
  id: string,
  environment: Environment,
  prefs: StackPreferences,
): Project {
  const blueprint = buildStackBlueprint(prefs);
  if (
    !blueprint ||
    !id ||
    project.example ||
    !isEnvironment(environment) ||
    project.services.some((s) => s.id === id) ||
    project.stackDrafts?.some((s) => s.id === id)
  )
    return project;
  return {
    ...project,
    stackDrafts: [...(project.stackDrafts ?? []), { ...blueprint, id, environment }],
    events: [
      { description: blueprint.preferences.name + ' stack blueprint saved', environment },
      ...project.events,
    ],
  };
}
export function servicesIn(project: Project, environment: Environment) {
  return project.services.filter((service) => service.environment === environment);
}
export function exampleUsage(services: readonly Service[]) {
  return services.reduce((cents, service) => cents + (service.exampleCents ?? 0), 0);
}
export function exampleProject(): Project {
  return {
    id: 'example-customer-assistant',
    name: 'Customer Assistant',
    type: 'AI application',
    budget: '100.00',
    example: true,
    services: [
      {
        id: 'web',
        name: 'Web Application',
        goal: 'app',
        environment: 'Production',
        state: 'example',
        exampleCents: 640,
        dependencies: ['model', 'database', 'monitoring'],
      },
      {
        id: 'model',
        name: 'AI Model',
        goal: 'serve',
        environment: 'Production',
        state: 'example',
        exampleCents: 2160,
        dependencies: [],
      },
      {
        id: 'database',
        name: 'Database',
        goal: 'database',
        environment: 'Production',
        state: 'example',
        exampleCents: 820,
        dependencies: ['cache'],
      },
      {
        id: 'cache',
        name: 'Cache',
        goal: 'cache',
        environment: 'Production',
        state: 'example',
        exampleCents: 320,
        dependencies: [],
      },
      {
        id: 'monitoring',
        name: 'Monitoring',
        goal: 'monitor',
        environment: 'Production',
        state: 'example',
        exampleCents: 240,
        dependencies: [],
      },
    ],
    events: [
      { description: 'Example services illustrated', environment: 'Production' },
      { description: 'Example project opened' },
    ],
  };
}
export function projectHref(id: string, environment?: Environment) {
  return (
    '/cloud/projects/' + encodeURIComponent(id) + (environment ? '?environment=' + environment : '')
  );
}
