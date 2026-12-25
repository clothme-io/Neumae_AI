import type { Experiment, ResearchProject, ResearchRole } from '@neumae/contracts';
import { roleFor, scopeValid, type ResearchActor } from './research';
import type { ResearchScope } from '@neumae/contracts';

/** UI-only eligibility, never a GPU, model-weight or execution permission. */
export function workspaceEligibility(
  project: ResearchProject,
  experiment: Experiment,
  role: ResearchRole,
  scope: ResearchScope,
  actor: ResearchActor,
  datasetUsable: boolean,
): string | null {
  if (
    !scopeValid(actor, project, scope) ||
    roleFor(actor, project) !== role ||
    !project.experiments.some((record) => record.id === experiment.id)
  )
    return 'Choose an authorized project workspace.';
  if (
    role === 'data-contributor' ||
    !actor.profile?.disciplines.some((d) => d !== 'data-contributor')
  )
    return 'Data contributors can review methodology and contribute datasets without running experiments.';
  if (
    !['lead', 'researcher', 'engineer'].includes(role) ||
    !experiment.contributors.includes(scope.identityId)
  )
    return 'Only assigned research or engineering collaborators can start this walkthrough.';
  if (project.status !== 'active') return 'This project is archived.';
  if (experiment.stage !== 'Exploration authorized')
    return 'Independent exploration authorization is required before starting a walkthrough.';
  if (!datasetUsable) return 'The pinned dataset version is blocked.';
  if (
    ![experiment.methodology, experiment.dataset, experiment.metric, experiment.criterion].every(
      (v) => v.trim(),
    )
  )
    return 'Complete experiment methodology and evaluation criteria first.';
  return null;
}

export type WalkthroughMode = 'complete' | 'interrupted';
export type RunStatus = 'queued' | 'preparing' | 'running' | 'completed' | 'failed' | 'cancelled';
export type PreviewRun = { id: number; status: RunStatus; mode: WalkthroughMode; step: number };
export type RunState = { current: PreviewRun | null; history: PreviewRun[] };
export const initialRunState: RunState = { current: null, history: [] };
export const walkthroughSteps = [
  'Prepare fictional baseline and dataset metadata',
  'Inspect illustrative parameter summaries',
  'Replay a synthetic evaluation comparison',
] as const;

export const activeRun = (status?: RunStatus) =>
  status === 'queued' || status === 'preparing' || status === 'running';
export type RunAction =
  | { type: 'start'; mode: WalkthroughMode; allowed: boolean }
  | { type: 'advance'; id: number }
  | { type: 'cancel'; id: number };

export function runReducer(state: RunState, action: RunAction): RunState {
  const run = state.current;
  if (action.type === 'start') {
    if (!action.allowed || activeRun(run?.status)) return state;
    return {
      current: { id: (run?.id ?? 0) + 1, status: 'queued', mode: action.mode, step: 0 },
      history: run ? [run, ...state.history].slice(0, 4) : state.history,
    };
  }
  if (!run || run.id !== action.id || !activeRun(run.status)) return state;
  if (action.type === 'cancel') return { ...state, current: { ...run, status: 'cancelled' } };
  if (run.status === 'queued') return { ...state, current: { ...run, status: 'preparing' } };
  if (run.status === 'preparing')
    return { ...state, current: { ...run, status: 'running', step: 1 } };
  if (run.mode === 'interrupted') return { ...state, current: { ...run, status: 'failed' } };
  return {
    ...state,
    current: {
      ...run,
      step: run.step + 1,
      status: run.step >= walkthroughSteps.length - 1 ? 'completed' : 'running',
    },
  };
}

export function runProgress(run: PreviewRun | null) {
  if (!run) return 0;
  if (run.status === 'completed') return 100;
  return Math.round((run.step / walkthroughSteps.length) * 100);
}
export function runLog(run: PreviewRun | null): string[] {
  if (!run) return [];
  const logs = ['Walkthrough queued locally; no resources allocated.'];
  if (run.status === 'preparing' || run.step > 0)
    logs.push('Preparing synthetic fixture metadata.');
  for (let i = 0; i < run.step; i++) logs.push(walkthroughSteps[i]);
  if (run.status === 'completed') logs.push('Walkthrough complete. No model was evaluated.');
  if (run.status === 'failed') logs.push('Simulated interruption. No result was generated.');
  if (run.status === 'cancelled') logs.push('Walkthrough cancelled. No job or charge incurred.');
  return logs;
}
