import type { Environment, Project } from './projects';

// Presentation vocabulary for fictional examples, not a backend state contract.
export const deploymentStates = [
  'queued',
  'provisioning',
  'running',
  'cancel-requested',
  'completed',
  'failed',
  'cancelled',
] as const;
export type DeploymentState = (typeof deploymentStates)[number];
export const deploymentLabels: Record<DeploymentState, string> = {
  queued: 'Queued',
  provisioning: 'Provisioning',
  running: 'Running',
  'cancel-requested': 'Cancellation requested',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};
const transitions: Record<DeploymentState, readonly DeploymentState[]> = {
  queued: ['provisioning', 'cancel-requested', 'failed'],
  provisioning: ['running', 'cancel-requested', 'failed'],
  running: ['completed', 'cancel-requested', 'failed'],
  'cancel-requested': ['cancelled', 'failed'],
  completed: [],
  failed: [],
  cancelled: [],
};
export const exampleScenarios = [
  'Successful training job',
  'Provisioning failure',
  'Cancelled job',
] as const;
export type ExampleScenario = (typeof exampleScenarios)[number];
export const examplePaths: Record<ExampleScenario, readonly DeploymentState[]> = {
  'Successful training job': ['queued', 'provisioning', 'running', 'completed'],
  'Provisioning failure': ['queued', 'provisioning', 'failed'],
  'Cancelled job': ['queued', 'provisioning', 'running', 'cancel-requested', 'cancelled'],
};
export function transitionExample(
  history: readonly DeploymentState[],
  next: DeploymentState,
): readonly DeploymentState[] {
  const last = history.at(-1);
  return last && transitions[last].includes(next) ? [...history, next] : history;
}
export function nextExampleStep(scenario: ExampleScenario, history: readonly DeploymentState[]) {
  const path = examplePaths[scenario];
  if (!history.length || !history.every((state, i) => path[i] === state)) return history;
  const next = path[history.length];
  return next ? transitionExample(history, next) : history;
}
export function deploymentPlans(
  projects: readonly Project[],
  projectId: string,
  environment: Environment,
  serviceId: string,
) {
  return projects
    .filter((p) => !p.example && (!projectId || p.id === projectId))
    .flatMap((project) =>
      project.services
        .filter(
          (s) =>
            s.environment === environment &&
            s.state === 'planned' &&
            (!serviceId || s.id === serviceId),
        )
        .map((service) => ({ project, service })),
    );
}
