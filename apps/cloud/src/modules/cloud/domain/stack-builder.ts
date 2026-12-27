// Local stack blueprint preferences. None of these components imply provider support or deployment.
import { budgetCents } from './cost-planner';
import { providers, regions } from './goals';
import { markupBasisPoints, transparentPrice } from './transparent-pricing';

export const stackRecipes = [
  {
    id: 'full-backend',
    title: 'Full backend',
    version: '0.1.0-preview',
    defaultMarkup: '20',
    maintenanceScope: 'Proposed recipe security and compatibility updates.',
    description: 'An API, database, cache and supporting services for an application.',
  },
  {
    id: 'kubernetes-backend',
    title: 'Kubernetes backend',
    version: '0.1.0-preview',
    defaultMarkup: '25',
    maintenanceScope:
      'Proposed orchestration, compatibility and security updates, staged upgrades and rollback.',
    description: 'A containerized backend with a cluster and horizontal scaling preferences.',
  },
] as const;
export type StackRecipeId = (typeof stackRecipes)[number]['id'];
export const trafficOptions = [
  'Development and testing',
  'Steady application traffic',
  'Growing application traffic',
] as const;
export const reliabilityOptions = [
  'Standard',
  'Higher availability requested',
  'Disaster recovery planning requested',
] as const;
export const optionalComponents = [
  { id: 'cache', name: 'Redis-compatible cache' },
  { id: 'queue', name: 'Message queue' },
  { id: 'worker', name: 'Background worker' },
  { id: 'storage', name: 'Object storage' },
  { id: 'telemetry', name: 'Logs, metrics and traces' },
  { id: 'backups', name: 'Database backups' },
] as const;
export type OptionalComponent = (typeof optionalComponents)[number]['id'];
export type StackPreferences = {
  recipeId: StackRecipeId;
  name: string;
  region: string;
  provider: string;
  traffic: (typeof trafficOptions)[number];
  reliability: (typeof reliabilityOptions)[number];
  monthlyBudget: string;
  markupPreference: string;
  optional: readonly OptionalComponent[];
};
export type StackNode = {
  id: string;
  name: string;
  description: string;
  dependencies: readonly string[];
  layer: 'Foundation' | 'Data' | 'Application' | 'Operations';
};
export type StackBlueprint = {
  preferences: StackPreferences;
  recipeVersion: string;
  defaultMarkup: string;
  maintenanceScope: string;
  nodes: readonly StackNode[];
};
export function findStackRecipe(id: string) {
  return stackRecipes.find((r) => r.id === id);
}
export function initialStackPreferences(recipeId: StackRecipeId, budget = ''): StackPreferences {
  const recipe = findStackRecipe(recipeId)!;
  return {
    recipeId,
    name: '',
    region: regions[0],
    provider: providers[0],
    traffic: trafficOptions[0],
    reliability: reliabilityOptions[0],
    monthlyBudget: budget,
    markupPreference: recipe.defaultMarkup,
    optional: optionalComponents.map((c) => c.id),
  };
}
// A worker needs a queue. Removing the queue removes the worker in the same edit.
export function toggleStackComponent(
  current: readonly OptionalComponent[],
  component: OptionalComponent,
): readonly OptionalComponent[] {
  if (!optionalComponents.some((c) => c.id === component)) return current;
  const next = new Set(current);
  if (next.has(component)) {
    next.delete(component);
    if (component === 'queue') next.delete('worker');
  } else {
    next.add(component);
    if (component === 'worker') next.add('queue');
  }
  return optionalComponents.map((c) => c.id).filter((id) => next.has(id));
}
export function validStackPreferences(prefs: StackPreferences) {
  return (
    !!findStackRecipe(prefs.recipeId) &&
    !!prefs.name.trim() &&
    prefs.name.trim().length <= 80 &&
    regions.some((r) => r === prefs.region) &&
    providers.some((p) => p === prefs.provider) &&
    trafficOptions.includes(prefs.traffic) &&
    reliabilityOptions.includes(prefs.reliability) &&
    budgetCents(prefs.monthlyBudget) !== undefined &&
    markupBasisPoints(prefs.markupPreference) !== undefined &&
    new Set(prefs.optional).size === prefs.optional.length &&
    prefs.optional.every((id) => optionalComponents.some((c) => c.id === id)) &&
    (!prefs.optional.includes('worker') || prefs.optional.includes('queue'))
  );
}
const node = (
  id: string,
  name: string,
  description: string,
  layer: StackNode['layer'],
  dependencies: readonly string[] = [],
): StackNode => ({ id, name, description, layer, dependencies });
export function stackTopology(
  prefs: Pick<StackPreferences, 'recipeId' | 'optional'>,
): readonly StackNode[] {
  const kubernetes = prefs.recipeId === 'kubernetes-backend';
  const has = (id: OptionalComponent) => prefs.optional.includes(id);
  const nodes: StackNode[] = [
    node('network', 'Private network', 'Environment-scoped networking preference', 'Foundation'),
    kubernetes
      ? node(
          'compute',
          'Kubernetes cluster',
          'Control plane and worker capacity to be reviewed',
          'Foundation',
          ['network'],
        )
      : node(
          'compute',
          'Application compute',
          'Container hosting or virtual server preference',
          'Foundation',
          ['network'],
        ),
    node('db', 'PostgreSQL database', 'Private application data', 'Data', ['network']),
  ];
  if (has('cache'))
    nodes.push(
      node('cache', 'Redis-compatible cache', 'Fast temporary application data', 'Data', [
        'network',
      ]),
    );
  if (has('queue'))
    nodes.push(node('queue', 'Message queue', 'Background jobs and events', 'Data', ['network']));
  if (has('storage')) nodes.push(node('storage', 'Object storage', 'Application files', 'Data'));
  nodes.push(
    node('api', 'Backend API', 'Containerized application; connect source later', 'Application', [
      'compute',
      'db',
      ...(['cache', 'queue', 'storage'] as const).filter(has),
    ]),
  );
  if (has('worker'))
    nodes.push(
      node('worker', 'Background worker', 'Processes queued tasks', 'Application', [
        'compute',
        'queue',
        'db',
      ]),
    );
  nodes.push(
    node('ingress', 'Ingress / load balancer', 'Route requests and request TLS', 'Application', [
      'api',
      'network',
    ]),
  );
  nodes.push(
    node('dns', 'Domain and DNS', 'Connect an authorized domain later', 'Application', ['ingress']),
  );
  if (kubernetes)
    nodes.push(
      node(
        'hpa',
        'Horizontal pod autoscaling',
        'Scaling preference only; runtime and metrics review required',
        'Operations',
        ['compute', 'api'],
      ),
    );
  if (has('telemetry'))
    nodes.push(
      node('telemetry', 'Logs, metrics and traces', 'Observability preference', 'Operations', [
        'api',
        'db',
        ...(has('worker') ? ['worker'] : []),
      ]),
    );
  if (has('backups'))
    nodes.push(
      node(
        'backups',
        'Database backups',
        'Backup and restore requirements to be reviewed',
        'Operations',
        ['db'],
      ),
    );
  return nodes;
}
export function buildStackBlueprint(prefs: StackPreferences): StackBlueprint | undefined {
  const recipe = findStackRecipe(prefs.recipeId);
  if (!recipe || !validStackPreferences(prefs)) return;
  return {
    preferences: { ...prefs, name: prefs.name.trim(), optional: [...prefs.optional] },
    recipeVersion: recipe.version,
    defaultMarkup: recipe.defaultMarkup,
    maintenanceScope: recipe.maintenanceScope,
    nodes: stackTopology(prefs),
  };
}
export function stackPricePreview(providerCost: string, markup: string, budget: string) {
  const providerCents = budgetCents(providerCost);
  const budgetLimit = budgetCents(budget);
  if (providerCents === undefined || budgetLimit === undefined) return;
  const price = transparentPrice(providerCents, markup);
  return price ? { ...price, fitsBudget: price.totalCents <= budgetLimit } : undefined;
}
