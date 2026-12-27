// Local application port; deliberately not an HTTP or OpenAPI contract.
import type { AIPlan } from '../domain/ai-plans';
import type { InfraPlan } from '../domain/infra-plans';
import type { Draft, GoalId } from '../domain/goals';
import type { MarketplaceDraft, MarketplaceRequirements } from '../domain/marketplace';
import type { BudgetThreshold, Environment, Project, ProjectType } from '../domain/projects';
import type { StackPreferences } from '../domain/stack-builder';
import type { TemplatePreferences } from '../domain/templates';

export type CloudScope = Readonly<{ identityId: string; tenantId: string; workspaceId: string }>;
export function cloudScopeKey(scope: CloudScope) {
  return JSON.stringify([scope.identityId, scope.tenantId, scope.workspaceId]);
}
export type CloudSnapshot = Readonly<{
  scope: CloudScope | null;
  projects: readonly Project[];
  marketplaceDraft?: MarketplaceDraft;
}>;
type Target = { projectId: string; environment: Environment };
export type CloudCommand =
  | { kind: 'create-project'; id: string; name: string; type: ProjectType; budget: string }
  | { kind: 'open-example' }
  | ({ kind: 'prepare-marketplace'; id: string; input: MarketplaceRequirements } & Target)
  | ({ kind: 'save-stack'; id: string; prefs: StackPreferences } & Target)
  | ({ kind: 'save-template'; id: string; templateId: string; prefs: TemplatePreferences } & Target)
  | { kind: 'save-budget'; projectId: string; budget: string; threshold: BudgetThreshold }
  | ({ kind: 'save-infrastructure'; id: string; plan: InfraPlan } & Target)
  | ({ kind: 'save-ai'; id: string; plan: AIPlan } & Target)
  | ({ kind: 'save-plan'; id: string; goal: GoalId; draft: Draft } & Target);
export type CloudFailure = 'scope-unavailable' | 'not-found' | 'invalid-input' | 'not-connected';
export type CloudResult =
  { ok: true; snapshot: CloudSnapshot; id?: string } | { ok: false; reason: CloudFailure };
export interface CloudPreviewRepository {
  readonly mode: 'preview';
  initial(scope: CloudScope | null): CloudSnapshot;
  execute(scope: CloudScope | null, snapshot: CloudSnapshot, command: CloudCommand): CloudResult;
}
// Connected operation status is deliberately separate from preview state.
// No Cloud operations exist in the approved OpenAPI contract yet.
export const cloudOperationsAvailability = { mode: 'connected', status: 'not-connected' } as const;
