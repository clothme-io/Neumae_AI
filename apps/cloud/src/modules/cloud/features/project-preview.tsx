'use client';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { resolveScope, usePreview } from '@neumae/account/tenancy';
import type { Environment, Project, ProjectType, BudgetThreshold } from '../domain/projects';
import type { InfraPlan } from '../domain/infra-plans';
import type { AIPlan } from '../domain/ai-plans';
import type { Draft, GoalId } from '../domain/goals';
import type { MarketplaceDraft, MarketplaceRequirements } from '../domain/marketplace';
import type { StackPreferences } from '../domain/stack-builder';
import type { TemplatePreferences } from '../domain/templates';
import {
  cloudScopeKey,
  type CloudCommand,
  type CloudScope,
  type CloudPreviewRepository,
} from '../application/cloud-repository';

type ProjectPreview = {
  projects: readonly Project[];
  marketplaceDraft?: MarketplaceDraft;
  prepareMarketplacePlan: (
    projectId: string,
    environment: Environment,
    input: MarketplaceRequirements,
  ) => string | undefined;
  saveStack: (projectId: string, environment: Environment, prefs: StackPreferences) => boolean;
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
export function CloudProjectProvider({
  children,
  repository,
}: {
  children: ReactNode;
  repository: CloudPreviewRepository;
}) {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  const scope =
    state.identityId && selected?.workspace.product === 'cloud'
      ? {
          identityId: state.identityId,
          tenantId: selected.tenant.id,
          workspaceId: selected.workspace.id,
        }
      : null;
  return (
    <ScopedPreview
      key={scope ? cloudScopeKey(scope) : 'no-cloud-scope'}
      scope={scope}
      repository={repository}
    >
      {children}
    </ScopedPreview>
  );
}
function ScopedPreview({
  children,
  scope,
  repository,
}: {
  children: ReactNode;
  scope: CloudScope | null;
  repository: CloudPreviewRepository;
}) {
  const [snapshot, setSnapshot] = useState(() => repository.initial(scope));
  const current = useRef(snapshot);
  // Event-only synchronous preview dispatch. The ref prevents two batched events
  // from overwriting each other's accepted operations before React renders.
  function execute(command: CloudCommand) {
    const result = repository.execute(scope, current.current, command);
    if (result.ok) {
      current.current = result.snapshot;
      setSnapshot(result.snapshot);
    }
    return result;
  }
  function createProject(name: string, type: ProjectType, budget: string) {
    const result = execute({ kind: 'create-project', id: crypto.randomUUID(), name, type, budget });
    return result.ok ? result.id : undefined;
  }
  function openExample() {
    const result = execute({ kind: 'open-example' });
    return result.ok ? (result.id ?? '') : '';
  }
  function prepareMarketplacePlan(
    projectId: string,
    environment: Environment,
    input: MarketplaceRequirements,
  ) {
    const result = execute({
      kind: 'prepare-marketplace',
      id: crypto.randomUUID(),
      projectId,
      environment,
      input,
    });
    return result.ok ? result.id : undefined;
  }
  function saveStack(projectId: string, environment: Environment, prefs: StackPreferences) {
    return execute({ kind: 'save-stack', id: crypto.randomUUID(), projectId, environment, prefs })
      .ok;
  }
  function saveTemplate(
    projectId: string,
    environment: Environment,
    templateId: string,
    prefs: TemplatePreferences,
  ) {
    return execute({
      kind: 'save-template',
      id: crypto.randomUUID(),
      projectId,
      environment,
      templateId,
      prefs,
    }).ok;
  }
  function saveBudgetPreference(projectId: string, budget: string, threshold: BudgetThreshold) {
    return execute({ kind: 'save-budget', projectId, budget, threshold }).ok;
  }
  function savePlan(projectId: string, goal: GoalId, environment: Environment, draft: Draft) {
    return execute({
      kind: 'save-plan',
      id: crypto.randomUUID(),
      projectId,
      goal,
      environment,
      draft,
    }).ok;
  }
  function saveAIPlan(projectId: string, environment: Environment, plan: AIPlan) {
    const result = execute({
      kind: 'save-ai',
      id: crypto.randomUUID(),
      projectId,
      environment,
      plan,
    });
    return result.ok ? result.id : undefined;
  }
  function saveInfraPlan(projectId: string, environment: Environment, plan: InfraPlan) {
    const result = execute({
      kind: 'save-infrastructure',
      id: crypto.randomUUID(),
      projectId,
      environment,
      plan,
    });
    return result.ok ? result.id : undefined;
  }
  return (
    <Context.Provider
      value={{
        projects: snapshot.projects,
        marketplaceDraft: snapshot.marketplaceDraft,
        prepareMarketplacePlan,
        saveTemplate,
        saveStack,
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
