import { cloudScopeKey, type CloudPreviewRepository } from '../application/cloud-repository';
import {
  addPlan,
  addStackDraft,
  addAIPlan,
  addInfraPlan,
  exampleProject,
  newProject,
  isEnvironment,
} from '../domain/projects';
import { validAIPlan } from '../domain/ai-plans';
import { validInfraPlan } from '../domain/infra-plans';
import { findGoal, validBudget, validDraft } from '../domain/goals';
import { validMarketplaceRequirements } from '../domain/marketplace';
import { applyTemplate } from '../domain/templates';
import { isBudgetThreshold, updateBudgetPreference } from '../domain/billing-preview';

export const previewCloudRepository: CloudPreviewRepository = {
  mode: 'preview',
  initial: (scope) => ({ scope, projects: [] }),
  execute(scope, snapshot, command) {
    if (!scope || !snapshot.scope || cloudScopeKey(scope) !== cloudScopeKey(snapshot.scope))
      return { ok: false, reason: 'scope-unavailable' };
    const invalid = { ok: false, reason: 'invalid-input' } as const;
    if (command.kind === 'create-project') {
      if (!command.id || snapshot.projects.some((p) => p.id === command.id)) return invalid;
      const project = newProject(command.id, command.name, command.type, command.budget);
      return project
        ? {
            ok: true,
            id: project.id,
            snapshot: { ...snapshot, projects: [...snapshot.projects, project] },
          }
        : invalid;
    }
    if (command.kind === 'open-example') {
      const project = exampleProject();
      return {
        ok: true,
        id: project.id,
        snapshot: snapshot.projects.some((p) => p.id === project.id)
          ? snapshot
          : { ...snapshot, projects: [...snapshot.projects, project] },
      };
    }
    const project = snapshot.projects.find((p) => p.id === command.projectId);
    if (!project) return { ok: false, reason: 'not-found' };
    if ('environment' in command && !isEnvironment(command.environment)) return invalid;
    if (
      'id' in command &&
      (!command.id ||
        project.services.some((s) => s.id === command.id) ||
        project.stackDrafts?.some((s) => s.id === command.id))
    )
      return invalid;
    if (command.kind === 'prepare-marketplace') {
      if (project.example || !validMarketplaceRequirements(command.input)) return invalid;
      return {
        ok: true,
        id: command.id,
        snapshot: {
          ...snapshot,
          marketplaceDraft: {
            ...command.input,
            id: command.id,
            projectId: project.id,
            environment: command.environment,
          },
        },
      };
    }
    let updated = project;
    switch (command.kind) {
      case 'save-budget':
        if (
          project.example ||
          !validBudget(command.budget) ||
          !isBudgetThreshold(command.threshold)
        )
          return invalid;
        updated = updateBudgetPreference(project, command.budget, command.threshold);
        break;
      case 'save-stack':
        updated = addStackDraft(project, command.id, command.environment, command.prefs);
        break;
      case 'save-template':
        updated = applyTemplate(
          project,
          command.templateId,
          command.id,
          command.environment,
          command.prefs,
        );
        break;
      case 'save-infrastructure':
        if (!validInfraPlan(command.plan)) return invalid;
        updated = addInfraPlan(project, command.id, command.environment, command.plan);
        break;
      case 'save-ai':
        if (!validAIPlan(command.plan)) return invalid;
        updated = addAIPlan(project, command.id, command.environment, command.plan);
        break;
      case 'save-plan': {
        const goal = findGoal(command.goal);
        if (!goal || !validDraft(goal, command.draft)) return invalid;
        updated = addPlan(project, command.id, command.goal, command.environment, command.draft);
        break;
      }
    }
    if (updated === project)
      return command.kind === 'save-budget' ? { ok: true, snapshot } : invalid;
    return {
      ok: true,
      id: 'id' in command ? command.id : undefined,
      snapshot: {
        ...snapshot,
        projects: snapshot.projects.map((p) => (p.id === project.id ? updated : p)),
      },
    };
  },
};
