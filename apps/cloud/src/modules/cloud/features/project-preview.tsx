'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { resolveScope, usePreview } from '@neumae/account/tenancy';
import {
  addPlan,
  addAIPlan,
  addInfraPlan,
  isEnvironment,
  exampleProject,
  newProject,
  type Environment,
  type Project,
  type ProjectType,
} from '../domain/projects';
import { validInfraPlan, type InfraPlan } from '../domain/infra-plans';
import { validAIPlan, type AIPlan } from '../domain/ai-plans';
import { findGoal, validDraft, type Draft, type GoalId } from '../domain/goals';

type ProjectPreview = {
  projects: readonly Project[];
  createProject: (name: string, type: ProjectType, budget: string) => string | undefined;
  openExample: () => string;
  saveInfraPlan: (
    projectId: string,
    environment: Environment,
    plan: InfraPlan,
  ) => string | undefined;
  saveAIPlan: (projectId: string, environment: Environment, plan: AIPlan) => string | undefined;
  savePlan: (projectId: string, goal: GoalId, environment: Environment, draft: Draft) => boolean;
};
const Context = createContext<ProjectPreview | null>(null);
export function CloudProjectPreview({ children }: { children: ReactNode }) {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  const key =
    state.identityId && selected?.workspace.product === 'cloud'
      ? [state.identityId, selected.tenant.id, selected.workspace.id].join(':')
      : 'no-cloud-scope';
  return (
    <ScopedPreview key={key} enabled={key !== 'no-cloud-scope'}>
      {children}
    </ScopedPreview>
  );
}
function ScopedPreview({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [projects, setProjects] = useState<readonly Project[]>([]);
  function createProject(name: string, type: ProjectType, budget: string) {
    if (!enabled) return;
    const project = newProject(crypto.randomUUID(), name, type, budget);
    if (!project) return;
    setProjects((current) => [...current, project]);
    return project.id;
  }
  function openExample() {
    const example = exampleProject();
    if (enabled)
      setProjects((current) =>
        current.some((project) => project.id === example.id) ? current : [...current, example],
      );
    return example.id;
  }
  function savePlan(projectId: string, goal: GoalId, environment: Environment, draft: Draft) {
    const definition = findGoal(goal);
    if (
      !enabled ||
      !definition ||
      !validDraft(definition, draft) ||
      !projects.some((project) => project.id === projectId)
    )
      return false;
    const id = crypto.randomUUID();
    setProjects((current) =>
      current.map((project) =>
        project.id === projectId ? addPlan(project, id, goal, environment, draft) : project,
      ),
    );
    return true;
  }
  function saveAIPlan(projectId: string, environment: Environment, plan: AIPlan) {
    if (
      !enabled ||
      !isEnvironment(environment) ||
      !validAIPlan(plan) ||
      !projects.some((project) => project.id === projectId)
    )
      return;
    const id = crypto.randomUUID();
    setProjects((current) =>
      current.map((project) =>
        project.id === projectId ? addAIPlan(project, id, environment, plan) : project,
      ),
    );
    return id;
  }
  function saveInfraPlan(projectId: string, environment: Environment, plan: InfraPlan) {
    if (
      !enabled ||
      !isEnvironment(environment) ||
      !validInfraPlan(plan) ||
      !projects.some((project) => project.id === projectId)
    )
      return;
    const id = crypto.randomUUID();
    setProjects((current) =>
      current.map((project) =>
        project.id === projectId ? addInfraPlan(project, id, environment, plan) : project,
      ),
    );
    return id;
  }
  return (
    <Context.Provider
      value={{ projects, createProject, openExample, savePlan, saveAIPlan, saveInfraPlan }}
    >
      {children}
    </Context.Provider>
  );
}
export function useCloudProjects() {
  const value = useContext(Context);
  if (!value) throw new Error('Cloud project preview requires its workspace composition');
  return value;
}
