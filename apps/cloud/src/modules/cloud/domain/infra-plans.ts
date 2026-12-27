import { markupBasisPoints, minimumMarkupPercent } from './transparent-pricing';
import { providers, regions, validBudget, type GoalId } from './goals';

import {
  additionalInfraKinds,
  type AdditionalInfraKind,
  defaultResourceSettings,
  isAdditionalKind,
  validResourceSettings,
  resetAdvancedResourceSettings,
  resourceFields,
} from './infra-resources';
export const infraKinds = [
  'virtual',
  'gpu',
  'bare-metal',
  'application',
  'database',
  ...additionalInfraKinds,
] as const;
export type InfraKind = (typeof infraKinds)[number];
export const infraCategories = ['All', 'Compute', 'Data', 'Networking'] as const;
export type InfraCategory = (typeof infraCategories)[number];
type CatalogItem = {
  id: string;
  title: string;
  description: string;
  category: Exclude<InfraCategory, 'All'>;
  kind: InfraKind;
};
export const infrastructureCatalog: readonly CatalogItem[] = [
  {
    id: 'virtual',
    title: 'Virtual servers',
    description: 'Flexible CPU and memory for your workloads.',
    category: 'Compute',
    kind: 'virtual',
  },
  {
    id: 'gpu',
    title: 'GPU compute',
    description: 'Accelerated resources for AI and computing.',
    category: 'Compute',
    kind: 'gpu',
  },
  {
    id: 'bare-metal',
    title: 'Bare metal',
    description: 'Dedicated physical hardware.',
    category: 'Compute',
    kind: 'bare-metal',
  },
  {
    id: 'application',
    title: 'Applications',
    description: 'Deploy websites, APIs and applications.',
    category: 'Compute',
    kind: 'application',
  },
  {
    id: 'database',
    title: 'Databases',
    description: 'Managed relational and document databases.',
    category: 'Data',
    kind: 'database',
  },
  {
    id: 'storage',
    title: 'Object storage',
    description: 'Store files, backups and datasets.',
    category: 'Data',
    kind: 'storage',
  },
  {
    id: 'volume',
    title: 'Persistent volumes',
    description: 'Keep data attached to compute services.',
    category: 'Data',
    kind: 'volume',
  },
  {
    id: 'cache',
    title: 'Caching',
    description: 'Fast access to frequently used data.',
    category: 'Data',
    kind: 'cache',
  },
  {
    id: 'messaging',
    title: 'Messaging & queues',
    description: 'Connect services and process background jobs.',
    category: 'Data',
    kind: 'messaging',
  },
  {
    id: 'network',
    title: 'Private networks',
    description: 'Secure connections between services.',
    category: 'Networking',
    kind: 'network',
  },
  {
    id: 'dns',
    title: 'Domains & DNS',
    description: 'Connect services to the internet.',
    category: 'Networking',
    kind: 'dns',
  },
  {
    id: 'load-balancer',
    title: 'Load balancing',
    description: 'Distribute traffic across applications.',
    category: 'Networking',
    kind: 'load-balancer',
  },
  {
    id: 'backups',
    title: 'Backups',
    description: 'Protect and recover important data.',
    category: 'Data',
    kind: 'backups',
  },
];
export const serverPurposes = [
  'Host a website',
  'Run an application or API',
  'Development and testing',
  'Run AI workloads',
  'Something else',
] as const;
export const gpuPurposes = [
  'Model training',
  'Model inference',
  'Scientific computing',
  'Rendering or other workloads',
] as const;
export const appPurposes = ['Website', 'Web application', 'API or background service'] as const;
export const appSources = [
  'Connect a code repository later',
  'Use an authorized container image later',
] as const;
export const appAccess = [
  'Private access',
  'Authenticated public access',
  'Public website',
] as const;
export const databaseEngines = [
  'PostgreSQL',
  'MySQL',
  'Document database',
  'Recommend a database',
] as const;
export const databaseWorkloads = [
  'A new application',
  'An established application',
  'A high-traffic business system',
] as const;
export const cpuOptions = ['1', '2', '4', '8', '16', '32'] as const;
export const memoryOptions = ['2', '4', '8', '16', '32', '64', '128'] as const;
export const diskOptions = ['20', '50', '100', '250', '500', '1000'] as const;
export const operatingSystems = ['Ubuntu', 'Debian', 'Rocky Linux'] as const;
export const accelerators = [
  'Recommend a compatible accelerator',
  'NVIDIA GPU preference',
  'AMD GPU preference',
] as const;
export const gpuCounts = ['1', '2', '4', '8'] as const;
export const instanceCounts = ['1', '2', '3', '4'] as const;
export type InfraMode = 'Simple' | 'Advanced';
type Common = {
  name: string;
  mode: InfraMode;
  region: string;
  budget: string;
  provider: string;
  markupPreference?: string;
};
type ComputePlan = Common & {
  kind: 'virtual' | 'gpu' | 'bare-metal';
  purpose: string;
  cpu: string;
  memory: string;
  disk: string;
  os: string;
  accelerator: string;
  gpuCount: string;
};
type ApplicationPlan = Common & {
  kind: 'application';
  purpose: string;
  source: string;
  access: string;
  instances: string;
};
type DatabasePlan = Common & {
  kind: 'database';
  engine: string;
  workload: string;
  backups: boolean;
  storage: string;
};
export type ResourcePlan = Common & {
  kind: AdditionalInfraKind;
  settings: Readonly<Record<string, string>>;
};
export type InfraPlan = ComputePlan | ApplicationPlan | DatabasePlan | ResourcePlan;
export function isResourcePlan(plan: InfraPlan): plan is ResourcePlan {
  return isAdditionalKind(plan.kind);
}
const has = (allowed: readonly string[], value: string) => allowed.includes(value);
export function isInfraKind(value: string): value is InfraKind {
  return has(infraKinds, value);
}
export function isCompute(plan: InfraPlan): plan is ComputePlan {
  return plan.kind === 'virtual' || plan.kind === 'gpu' || plan.kind === 'bare-metal';
}
export function initialInfraPlan(kind: InfraKind): InfraPlan {
  const common: Common = {
    name: '',
    mode: 'Simple',
    region: regions[0],
    budget: '',
    provider: providers[0],
  };
  if (isAdditionalKind(kind)) return { ...common, kind, settings: defaultResourceSettings(kind) };
  if (kind === 'application')
    return {
      ...common,
      kind,
      purpose: appPurposes[0],
      source: appSources[0],
      access: appAccess[0],
      instances: '1',
    };
  if (kind === 'database')
    return {
      ...common,
      kind,
      engine: databaseEngines[0],
      workload: databaseWorkloads[0],
      backups: true,
      storage: '20',
    };
  return {
    ...common,
    kind,
    purpose: kind === 'gpu' ? gpuPurposes[0] : serverPurposes[0],
    cpu: '2',
    memory: '4',
    disk: '50',
    os: operatingSystems[0],
    accelerator: accelerators[0],
    gpuCount: '1',
  };
}
export function validInfraIdentity(plan: InfraPlan) {
  return plan.name.trim().length > 0 && plan.name.trim().length <= 80 && isInfraKind(plan.kind);
}
export function validInfraPlan(plan: InfraPlan): boolean {
  if (
    !validInfraIdentity(plan) ||
    markupBasisPoints(plan.markupPreference ?? minimumMarkupPercent) === undefined ||
    !validBudget(plan.budget) ||
    !has(regions, plan.region) ||
    !has(providers, plan.provider) ||
    !has(['Simple', 'Advanced'], plan.mode)
  )
    return false;
  if (plan.mode === 'Simple' && plan.provider !== providers[0]) return false;
  if (isResourcePlan(plan))
    return validResourceSettings(plan.kind, plan.settings, plan.mode === 'Simple');
  if (isCompute(plan))
    return (
      has(plan.kind === 'gpu' ? gpuPurposes : serverPurposes, plan.purpose) &&
      has(cpuOptions, plan.cpu) &&
      has(memoryOptions, plan.memory) &&
      has(diskOptions, plan.disk) &&
      has(operatingSystems, plan.os) &&
      has(accelerators, plan.accelerator) &&
      has(gpuCounts, plan.gpuCount)
    );
  if (plan.kind === 'application')
    return (
      has(appPurposes, plan.purpose) &&
      has(appSources, plan.source) &&
      has(appAccess, plan.access) &&
      has(instanceCounts, plan.instances)
    );
  return (
    plan.kind === 'database' &&
    has(databaseEngines, plan.engine) &&
    has(databaseWorkloads, plan.workload) &&
    typeof plan.backups === 'boolean' &&
    has(diskOptions, plan.storage)
  );
}
export function switchInfraMode(plan: InfraPlan, mode: InfraMode): InfraPlan {
  if (mode === 'Advanced') return { ...plan, mode };
  const defaults = initialInfraPlan(plan.kind);
  const common = { mode, provider: providers[0] };
  if (isResourcePlan(plan))
    return {
      ...plan,
      ...common,
      settings: resetAdvancedResourceSettings(plan.kind, plan.settings),
    };
  if (isCompute(plan) && isCompute(defaults))
    return {
      ...plan,
      ...common,
      cpu: defaults.cpu,
      memory: defaults.memory,
      disk: defaults.disk,
      os: defaults.os,
      accelerator: defaults.accelerator,
      gpuCount: defaults.gpuCount,
    };
  if (plan.kind === 'database' && defaults.kind === 'database')
    return { ...plan, ...common, storage: defaults.storage };
  if (plan.kind === 'application' && defaults.kind === 'application')
    return { ...plan, ...common, instances: defaults.instances };
  return plan;
}
export type ServiceGoal = GoalId | AdditionalInfraKind;
export function infraGoal(kind: InfraKind): ServiceGoal {
  return isAdditionalKind(kind)
    ? kind
    : kind === 'application'
      ? 'app'
      : kind === 'database'
        ? 'database'
        : 'server';
}
export function infraTitle(kind: InfraKind) {
  return infrastructureCatalog.find((item) => item.kind === kind)?.title ?? 'Infrastructure';
}
export function infraSummary(plan: InfraPlan): readonly { label: string; value: string }[] {
  const common = [
    {
      label: 'Neumae markup preference',
      value: (plan.markupPreference ?? minimumMarkupPercent) + '%',
    },
    { label: 'Mode', value: plan.mode },
    { label: 'Region preference', value: plan.region },
    { label: 'Provider preference', value: plan.provider },
    {
      label: 'Monthly budget preference',
      value: validBudget(plan.budget) ? '$' + plan.budget + ' USD' : 'Not set',
    },
  ];
  if (isResourcePlan(plan))
    return [
      ...resourceFields[plan.kind]
        .filter((item) => !item.advanced || plan.mode === 'Advanced')
        .map((item) => ({ label: item.label, value: plan.settings[item.id] })),
      ...common,
    ];
  if (isCompute(plan))
    return [
      { label: 'Purpose', value: plan.purpose },
      ...(plan.mode === 'Advanced'
        ? [
            { label: 'CPU preference', value: plan.cpu + ' cores' },
            { label: 'Memory preference', value: plan.memory + ' GB' },
            { label: 'Disk preference', value: plan.disk + ' GB' },
            { label: 'Operating system preference', value: plan.os },
            ...(plan.kind === 'gpu'
              ? [
                  { label: 'Accelerator preference', value: plan.accelerator },
                  { label: 'GPU count preference', value: plan.gpuCount },
                ]
              : []),
          ]
        : []),
      ...common,
    ];
  if (plan.kind === 'application')
    return [
      { label: 'Application type', value: plan.purpose },
      { label: 'Source preference', value: plan.source },
      { label: 'Access preference', value: plan.access },
      ...(plan.mode === 'Advanced'
        ? [{ label: 'Instance count preference', value: plan.instances }]
        : []),
      ...common,
    ];
  if (plan.kind !== 'database') return common;
  return [
    { label: 'Engine preference', value: plan.engine },
    { label: 'Workload', value: plan.workload },
    { label: 'Automatic backups', value: plan.backups ? 'Requested' : 'Not requested' },
    ...(plan.mode === 'Advanced'
      ? [{ label: 'Storage preference', value: plan.storage + ' GB' }]
      : []),
    ...common,
  ];
}
export function infraHref(
  kind?: InfraKind,
  projectId?: string,
  environment?: string,
  marketplaceToken?: string,
) {
  const query = new URLSearchParams();
  if (projectId) query.set('project', projectId);
  if (environment) query.set('environment', environment);
  if (marketplaceToken) query.set('draft', marketplaceToken);
  return (
    '/cloud/infrastructure' + (kind ? '/' + kind : '') + (query.size ? '?' + query.toString() : '')
  );
}
export function infraDetailHref(projectId: string, serviceId: string) {
  return (
    '/cloud/infrastructure/plans/' +
    encodeURIComponent(serviceId) +
    '?project=' +
    encodeURIComponent(projectId)
  );
}
