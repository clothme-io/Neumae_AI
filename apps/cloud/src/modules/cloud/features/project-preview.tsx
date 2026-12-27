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
  type BudgetThreshold,
} from '../domain/projects';
import { validInfraPlan, type InfraPlan } from '../domain/infra-plans';
import { validAIPlan, type AIPlan } from '../domain/ai-plans';
import { findGoal, validDraft, validBudget, type Draft, type GoalId } from '../domain/goals';
import {
  validMarketplaceRequirements,
  type MarketplaceDraft,
  type MarketplaceRequirements,
} from '../domain/marketplace';
import { applyTemplate, type TemplatePreferences } from '../domain/templates';
import { isBudgetThreshold, updateBudgetPreference } from '../domain/billing-preview';

type ProjectPreview = {
  projects: readonly Project[];
  marketplaceDraft?: MarketplaceDraft;
  prepareMarketplacePlan: (
    projectId: string,
    environment: Environment,
    input: MarketplaceRequirements,
  ) => string | undefined;
  saveTemplate: (
    projectId: string,
    environment: Environment,
    templateId: string,
    prefs: TemplatePreferences,
  ) => boolean;
  createProject: (name: string, type: ProjectType, budget: string) => string | undefined;
  openExample: () => string;
  saveBudgetPreference: (projectId: string, budget: string, threshold: BudgetThreshold) => boolean;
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
  const [marketplaceDraft, setMarketplaceDraft] = useState<MarketplaceDraft>();
  function prepareMarketplacePlan(
    projectId: string,
    environment: Environment,
    input: MarketplaceRequirements,
  ) {
    if (
      !enabled ||
      !isEnvironment(environment) ||
      !validMarketplaceRequirements(input) ||
      !projects.some((project) => project.id === projectId && !project.example)
    )
      return;
    const id = crypto.randomUUID();
    setMarketplaceDraft({ ...input, id, projectId, environment });
    return id;
  }
  function saveTemplate(
    projectId: string,
    environment: Environment,
    templateId: string,
    prefs: TemplatePreferences,
  ) {
    const project = projects.find((p) => p.id === projectId);
    if (!enabled || !project) return false;
    const instanceId = crypto.randomUUID();
    if (applyTemplate(project, templateId, instanceId, environment, prefs) === project)
      return false;
    setProjects((current) =>
      current.map((p) =>
        p.id === projectId ? applyTemplate(p, templateId, instanceId, environment, prefs) : p,
      ),
    );
    return true;
  }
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
  function saveBudgetPreference(projectId: string, budget: string, threshold: BudgetThreshold) {
    if (
      !enabled ||
      !validBudget(budget) ||
      !isBudgetThreshold(threshold) ||
      !projects.some((project) => project.id === projectId && !project.example)
    )
      return false;
    setProjects((current) =>
      current.map((project) =>
        project.id === projectId ? updateBudgetPreference(project, budget, threshold) : project,
      ),
    );
    return true;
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
      value={{
        projects,
        marketplaceDraft,
        prepareMarketplacePlan,
        saveTemplate,
        createProject,
        openExample,
        savePlan,
        saveAIPlan,
        saveInfraPlan,
        saveBudgetPreference,
      }}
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
