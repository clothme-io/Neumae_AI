import {
  researchCategories,
  researchRoles,
  researchVisibilities,
  type ContributorProfile,
  type Experiment,
  type ExperimentDraft,
  type ExperimentStage,
  type ResearchCategory,
  type ResearchDraft,
  type ResearchOwner,
  type ResearchProject,
  type ResearchScope,
  type ResearchSummary,
  type ResearchRole,
  type WorkspaceScope,
} from '@neumae/contracts';
import type { Baseline, ContributorDiscipline } from '@neumae/contracts';
import { isDiscipline, validText } from './contributors';

export type ResearchActor = {
  identityId: string | null;
  name: string;
  profile: ContributorProfile | null;
  active: WorkspaceScope | null;
  owner: ResearchOwner | null;
  canCreate: boolean;
};
export const roleNames: Record<ResearchRole, string> = {
  lead: 'Project lead',
  researcher: 'Research collaborator',
  engineer: 'Engineering collaborator',
  'data-contributor': 'Data collaborator',
  reviewer: 'Independent reviewer',
  observer: 'Observer',
};
export const visibilityNames = {
  public: 'Public',
  community: 'Community',
  private: 'Private',
} as const;
export const disciplineNames: Record<ContributorDiscipline, string> = {
  researcher: 'Research',
  engineer: 'Engineering',
  'data-contributor': 'Data',
};
export const defaultRole = (profile: ContributorProfile): ResearchRole => profile.primary;
export function admitted(actor: ResearchActor) {
  return !!actor.identityId && actor.profile?.identityId === actor.identityId;
}
export const sameWorkspace = (a: WorkspaceScope | null, b: WorkspaceScope | null) =>
  !!a &&
  !!b &&
  a.identityId === b.identityId &&
  a.tenantId === b.tenantId &&
  a.workspaceId === b.workspaceId;
export function ownerAllowsVisibility(
  owner: ResearchOwner,
  visibility: ResearchSummary['visibility'],
) {
  return owner.kind === 'institution' || owner.kind === 'organization'
    ? visibility === 'private'
    : true;
}
export function contextAllowed(actor: ResearchActor, p: ResearchProject) {
  if (!admitted(actor) || !actor.active || !actor.owner) return false;
  if (
    actor.active.tenantId === p.owner.tenantId &&
    actor.active.workspaceId === p.owner.workspaceId
  )
    return true;
  // Explicit community-project grants operate from personal context, never another institutional context.
  return (
    p.owner.kind !== 'institution' &&
    p.owner.kind !== 'organization' &&
    p.visibility !== 'private' &&
    actor.owner.kind === 'personal'
  );
}
export function roleFor(actor: ResearchActor, p: ResearchProject) {
  return contextAllowed(actor, p)
    ? (p.members.find((m) => m.identityId === actor.identityId)?.role ?? null)
    : null;
}
export function scopeFor(actor: ResearchActor, p: ResearchProject): ResearchScope | null {
  return roleFor(actor, p) && actor.active
    ? {
        ...actor.active,
        projectId: p.id,
        ownerTenantId: p.owner.tenantId,
        ownerWorkspaceId: p.owner.workspaceId,
      }
    : null;
}
export function scopeValid(actor: ResearchActor, p: ResearchProject, scope: ResearchScope) {
  return (
    !!roleFor(actor, p) &&
    sameWorkspace(actor.active, scope) &&
    scope.projectId === p.id &&
    scope.ownerTenantId === p.owner.tenantId &&
    scope.ownerWorkspaceId === p.owner.workspaceId
  );
}
export function discoverable(actor: ResearchActor, p: ResearchProject) {
  return (
    p.visibility === 'public' ||
    (p.visibility === 'community' && admitted(actor)) ||
    !!roleFor(actor, p)
  );
}
export function summary(p: ResearchProject): ResearchSummary {
  const { id, name, description, category, visibility, baseline, disciplines, status } = p;
  return { id, name, description, category, visibility, baseline, disciplines, status };
}
export function canWrite(role: ResearchRole | null) {
  return role !== null && ['lead', 'researcher', 'engineer', 'data-contributor'].includes(role);
}
export function allowedRoles(disciplines: readonly ContributorDiscipline[]): ResearchRole[] {
  return researchRoles.filter(
    (r) =>
      r !== 'lead' &&
      (r === 'observer' ||
        (r === 'reviewer' && disciplines.some((d) => d !== 'data-contributor')) ||
        disciplines.some((d) => d === r)),
  );
}
export function validDisciplines(d: readonly ContributorDiscipline[]) {
  return d.length > 0 && new Set(d).size === d.length && d.every(isDiscipline);
}
export function validateDraft(d: ResearchDraft, models: readonly Baseline[], owner: ResearchOwner) {
  if (
    !validText(d.name, 3, 80) ||
    !validText(d.description, 10, 350) ||
    ![d.objectives, d.hypothesis, d.evaluation].every((v) => validText(v, 5, 1500))
  )
    return 'Enter a project name, public-safe summary, objectives, hypothesis and evaluation criteria.';
  if (
    !researchCategories.includes(d.category as ResearchCategory) ||
    !researchVisibilities.includes(d.visibility) ||
    !ownerAllowsVisibility(owner, d.visibility) ||
    !validDisciplines(d.disciplines) ||
    !models.some((m) => m.id === d.baselineId)
  )
    return 'Choose an allowed visibility, category, baseline and contribution disciplines.';
  return null;
}
export function validateExperiment(d: ExperimentDraft, p: ResearchProject, author: string) {
  if (!validText(d.title, 3, 100) || !validText(d.hypothesis, 5, 1500))
    return 'Provide a title and hypothesis.';
  if (
    !d.contributors.includes(author) ||
    new Set(d.contributors).size !== d.contributors.length ||
    !d.contributors.every((id) => p.members.some((m) => m.identityId === id && canWrite(m.role)))
  )
    return 'Choose project collaborators; the author is required.';
  if (
    d.reviewer &&
    (d.contributors.includes(d.reviewer) ||
      !p.members.some((m) => m.identityId === d.reviewer && m.role === 'reviewer'))
  )
    return 'Select a separate assigned project reviewer.';
  if ([d.methodology, d.dataset, d.metric, d.criterion].some((v) => v.length > 1500))
    return 'Keep research fields within 1500 characters.';
  return null;
}
export function nextStages(
  e: Experiment,
  actor: ResearchActor,
  role: ResearchRole | null,
): ExperimentStage[] {
  const author = e.author === actor.identityId && canWrite(role);
  const independent =
    role === 'reviewer' &&
    e.reviewer === actor.identityId &&
    !e.contributors.includes(actor.identityId ?? '');
  switch (e.stage) {
    case 'Draft':
      return author &&
        [e.methodology, e.dataset, e.metric, e.criterion].every((v) => validText(v, 3, 1500))
        ? ['Methodology defined']
        : [];
    case 'Methodology defined':
      return author && e.reviewer ? ['Review requested'] : [];
    case 'Review requested':
      return independent ? ['Exploration authorized', 'Needs revision'] : [];
    case 'Results recorded':
      return author ? ['Independent validation'] : [];
    case 'Independent validation':
      return independent ? ['Validated', 'Needs revision', 'Negative results'] : [];
    case 'Needs revision':
      return author ? ['Draft'] : [];
    default:
      return [];
  }
}
