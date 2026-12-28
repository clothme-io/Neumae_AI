import { initialAIPlan, validAIPlan, type AIKind, type AIPlan } from './ai-plans';
import { initialInfraPlan, validInfraPlan, type InfraKind, type InfraPlan } from './infra-plans';
import { regions, validBudget } from './goals';
import { markupBasisPoints, minimumMarkupPercent } from './transparent-pricing';
import { budgetCents } from './cost-planner';
import { addAIPlan, addInfraPlan, isEnvironment, type Project, type Environment } from './projects';

type TemplateNode = {
  key: string;
  name: string;
  kind: InfraKind | AIKind;
  dependencies: readonly string[];
};
export type TemplateDefinition = {
  id: string;
  title: string;
  description: string;
  category: 'Applications' | 'Data' | 'AI';
  version: string;
  defaultMarkup: string;
  maintenanceScope: string;
  nodes: readonly TemplateNode[];
};
const node = (
  key: string,
  name: string,
  kind: TemplateNode['kind'],
  dependencies: readonly string[] = [],
): TemplateNode => ({ key, name, kind, dependencies });
export const templates: readonly TemplateDefinition[] = [
  {
    id: 'web-stack',
    title: 'Web application stack',
    description: 'Application, database and cache for a new website or API.',
    category: 'Applications',
    version: '0.2.0-preview',
    defaultMarkup: '20',
    maintenanceScope:
      'Proposed recipe compatibility and security updates; no managed updates connected.',
    nodes: [
      node('app', 'Application', 'application', ['db', 'cache']),
      node('db', 'Database', 'database'),
      node('cache', 'Cache', 'cache'),
    ],
  },
  {
    id: 'data-stack',
    title: 'Database with backups',
    description: 'A database and separate backup configuration plan.',
    category: 'Data',
    version: '0.1.0-preview',
    defaultMarkup: minimumMarkupPercent,
    maintenanceScope: 'No ongoing update service specified.',
    nodes: [node('db', 'Database', 'database'), node('backup', 'Backups', 'backups', ['db'])],
  },
  {
    id: 'model-serving',
    title: 'Private model serving',
    description: 'A private inference plan with dedicated object storage preferences.',
    category: 'AI',
    version: '0.1.0-preview',
    defaultMarkup: minimumMarkupPercent,
    maintenanceScope: 'No ongoing update service specified.',
    nodes: [
      node('serve', 'Model serving', 'serve', ['storage']),
      node('storage', 'Model storage', 'storage'),
    ],
  },
  {
    id: 'training-stack',
    title: 'Model training workspace',
    description: 'A training plan and dataset storage; model and data chosen later.',
    category: 'AI',
    version: '0.1.0-preview',
    defaultMarkup: minimumMarkupPercent,
    maintenanceScope: 'No ongoing update service specified.',
    nodes: [
      node('train', 'Model training', 'train', ['storage']),
      node('storage', 'Dataset storage', 'storage'),
    ],
  },
  {
    id: 'worker-stack',
    title: 'Background processing',
    description: 'Application, queue and cache for processing tasks.',
    category: 'Applications',
    version: '0.1.0-preview',
    defaultMarkup: minimumMarkupPercent,
    maintenanceScope: 'No ongoing update service specified.',
    nodes: [
      node('worker', 'Worker application', 'application', ['queue', 'cache']),
      node('queue', 'Message queue', 'messaging'),
      node('cache', 'Cache', 'cache'),
    ],
  },
  {
    id: 'gpu-stack',
    title: 'GPU workspace',
    description: 'Accelerated compute with persistent volume configuration.',
    category: 'AI',
    version: '0.1.0-preview',
    defaultMarkup: minimumMarkupPercent,
    maintenanceScope: 'No ongoing update service specified.',
    nodes: [
      node('gpu', 'GPU compute', 'gpu', ['volume']),
      node('volume', 'Persistent volume', 'volume'),
    ],
  },
];
export const templateCategories = ['All', 'Applications', 'Data', 'AI'] as const;
export type TemplateCategory = (typeof templateCategories)[number];
export function findTemplate(id: string) {
  return templates.find((t) => t.id === id);
}
export function filterTemplates(category: TemplateCategory, search: string) {
  return templates.filter(
    (t) =>
      (category === 'All' || t.category === category) &&
      (t.title + ' ' + t.description).toLowerCase().includes(search.trim().toLowerCase()),
  );
}
export type TemplatePreferences = {
  name: string;
  region: string;
  monthlyBudget: string;
  trainingBudget: string;
  markupPreference?: string;
};
export type PlannedTemplateNode = {
  node: TemplateNode;
  plan: AIPlan | InfraPlan;
  budgetUnit: 'month' | 'training job';
};
const decimal = (cents: number) => (cents / 100).toFixed(2);
export function hasTraining(template: TemplateDefinition) {
  return template.nodes.some((n) => n.kind === 'train');
}
export function buildTemplatePlans(
  template: TemplateDefinition,
  prefs: TemplatePreferences,
): readonly PlannedTemplateNode[] | undefined {
  const prefix = prefs.name.trim(),
    monthly = budgetCents(prefs.monthlyBudget);
  const markupPreference = prefs.markupPreference ?? template.defaultMarkup;
  const monthlyCount = template.nodes.filter((n) => n.kind !== 'train').length;
  if (
    markupBasisPoints(template.defaultMarkup) === undefined ||
    markupBasisPoints(markupPreference) === undefined ||
    !prefix ||
    prefix.length > 50 ||
    !regions.some((r) => r === prefs.region) ||
    monthly === undefined ||
    monthly < monthlyCount ||
    !monthlyCount ||
    (hasTraining(template) && !validBudget(prefs.trainingBudget))
  )
    return;
  let index = 0;
  const plans = template.nodes.map((n) => {
    const budgetUnit = n.kind === 'train' ? ('training job' as const) : ('month' as const);
    const budget =
      n.kind === 'train'
        ? prefs.trainingBudget
        : decimal(Math.floor(monthly / monthlyCount) + (index++ < monthly % monthlyCount ? 1 : 0));
    const common = {
      name: prefix + ' / ' + n.name,
      region: prefs.region,
      budget,
      markupPreference,
    };
    const plan =
      n.kind === 'train' || n.kind === 'serve'
        ? { ...initialAIPlan(n.kind), ...common }
        : { ...initialInfraPlan(n.kind), ...common };
    return { node: n, plan, budgetUnit };
  });
  return plans.every(({ plan }) =>
    plan.kind === 'train' || plan.kind === 'serve' ? validAIPlan(plan) : validInfraPlan(plan),
  )
    ? plans
    : undefined;
}
export function applyTemplate(
  project: Project,
  templateId: string,
  instanceId: string,
  environment: Environment,
  prefs: TemplatePreferences,
): Project {
  const template = findTemplate(templateId);
  if (!template || !instanceId || project.example || !isEnvironment(environment)) return project;
  const plans = buildTemplatePlans(template, prefs);
  if (!plans) return project;
  const ids = Object.fromEntries(plans.map(({ node }) => [node.key, instanceId + '--' + node.key]));
  if (project.services.some((s) => Object.values(ids).includes(s.id))) return project;
  let updated = project;
  for (const { node, plan } of plans) {
    const next =
      plan.kind === 'train' || plan.kind === 'serve'
        ? addAIPlan(updated, ids[node.key], environment, plan)
        : addInfraPlan(updated, ids[node.key], environment, plan);
    if (next === updated) return project; // Atomic: never retain a partially built recipe.
    updated = next;
  }
  return {
    ...updated,
    services: updated.services.map((s) => {
      const entry = plans.find(({ node }) => ids[node.key] === s.id);
      return entry
        ? {
            ...s,
            dependencies: entry.node.dependencies.map((key) => ids[key]),
            templateOrigin: {
              id: template.id,
              version: template.version,
              instanceId,
              defaultMarkup: template.defaultMarkup,
              maintenanceScope: template.maintenanceScope,
            },
          }
        : s;
    }),
    events: [
      { description: template.title + ' template plans saved', environment },
      ...project.events,
    ],
  };
}
