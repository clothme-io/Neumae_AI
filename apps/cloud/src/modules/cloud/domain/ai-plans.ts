import { markupBasisPoints, minimumMarkupPercent } from './transparent-pricing';
import { preferences, regions, validBudget } from './goals';

export const aiKinds = ['train', 'serve'] as const;
export type AIKind = (typeof aiKinds)[number];
export const modelSources = [
  'Choose a compatible model later',
  'Bring an authorized model later',
] as const;
export const dataSources = [
  'Documents',
  'Existing datasets',
  'Private storage',
  'Structured examples',
] as const;
export const trainingObjectives = [
  'Business knowledge',
  'Customer support',
  'Coding and reasoning',
  'A custom task',
] as const;
export const accessScopes = [
  'Only me or my organization',
  'External customers through an authenticated API',
] as const;
export const trafficLevels = [
  'Development and testing',
  'A small application',
  'A production application',
] as const;
type Common = {
  name: string;
  modelSource: string;
  preference: string;
  region: string;
  budget: string;
  markupPreference?: string;
};
export type TrainingPlan = Common & { kind: 'train'; dataSource: string; objective: string };
export type ServingPlan = Common & { kind: 'serve'; access: string; traffic: string };
export type AIPlan = TrainingPlan | ServingPlan;
export function isAIKind(value: string): value is AIKind {
  return aiKinds.some((kind) => kind === value);
}
export function initialAIPlan(kind: AIKind): AIPlan {
  const common = {
    name: '',
    modelSource: modelSources[0],
    preference: preferences[1].value,
    region: regions[0],
    budget: '',
  };
  return kind === 'train'
    ? { ...common, kind, dataSource: dataSources[0], objective: trainingObjectives[0] }
    : { ...common, kind, access: accessScopes[0], traffic: trafficLevels[0] };
}
export function validAIIdentity(plan: AIPlan) {
  return (
    plan.name.trim().length > 0 &&
    plan.name.trim().length <= 80 &&
    modelSources.some((source) => source === plan.modelSource)
  );
}
export function validAIPlan(plan: AIPlan) {
  if (
    markupBasisPoints(plan.markupPreference ?? minimumMarkupPercent) === undefined ||
    !validAIIdentity(plan) ||
    !validBudget(plan.budget) ||
    !regions.some((region) => region === plan.region) ||
    !preferences.some((pref) => pref.value === plan.preference)
  )
    return false;
  return plan.kind === 'train'
    ? dataSources.some((source) => source === plan.dataSource) &&
        trainingObjectives.some((objective) => objective === plan.objective)
    : plan.kind === 'serve' &&
        accessScopes.some((access) => access === plan.access) &&
        trafficLevels.some((traffic) => traffic === plan.traffic);
}
export function aiHref(kind?: AIKind, projectId?: string, environment?: string) {
  const query = new URLSearchParams();
  if (projectId) query.set('project', projectId);
  if (environment) query.set('environment', environment);
  return '/cloud/ai' + (kind ? '/' + kind : '') + (query.size ? '?' + query.toString() : '');
}
export function aiDetailHref(projectId: string, serviceId: string) {
  return (
    '/cloud/ai/plans/' + encodeURIComponent(serviceId) + '?project=' + encodeURIComponent(projectId)
  );
}
