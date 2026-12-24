import {
  datasetCategories,
  datasetKinds,
  datasetUses,
  datasetVisibilities,
  type Dataset,
  type DatasetContribution,
  type DatasetDraft,
  type DatasetExample,
  type DatasetGrant,
  type DatasetRole,
  type DatasetScope,
  type DatasetSummary,
  type DatasetUse,
  type DatasetVersion,
  type DatasetVersionSummary,
  type ResearchOwner,
  type ResearchScope,
  type WorkspaceScope,
  type ContributorProfile,
} from '@neumae/contracts';

export type DatasetActor = {
  identityId: string | null;
  name: string;
  profile: ContributorProfile | null;
  active: WorkspaceScope | null;
  owner: ResearchOwner | null;
  canCreate: boolean;
};
export type DatasetProjectAccess = {
  scope: ResearchScope;
  owner: ResearchOwner;
  name: string;
  visibility: 'public' | 'community' | 'private';
  active: boolean;
  reviewerIds: string[];
  experimentIds: string[];
  writableExperimentIds: string[];
};
export type DatasetProjectPort = {
  projects(): DatasetProjectAccess[];
  get(id: string): DatasetProjectAccess | null;
};
export type DatasetCandidate = { id: string; name: string };
export const visibilityLabels: Record<Dataset['visibility'], string> = {
  public: 'Public',
  community: 'Community',
  project: 'Project restricted',
  private: 'Private',
  'institutional-private': 'Institutional private',
};
export const useLabels: Record<DatasetUse, string> = {
  evaluation: 'Evaluation',
  training: 'Training',
};
export const versionLabel = (v: number) => 'v' + v + '.0';
export const admitted = (a: DatasetActor) =>
  !!a.identityId && a.profile?.identityId === a.identityId;
export const sameScope = (a: WorkspaceScope | null, b: WorkspaceScope) =>
  !!a &&
  a.identityId === b.identityId &&
  a.tenantId === b.tenantId &&
  a.workspaceId === b.workspaceId;
export const isOwnerContext = (a: DatasetActor, d: Dataset) =>
  !!a.active &&
  a.active.tenantId === d.owner.tenantId &&
  a.active.workspaceId === d.owner.workspaceId;
export const institution = (o: ResearchOwner) =>
  o.kind === 'institution' || o.kind === 'organization';
export const validUses = (uses: readonly DatasetUse[]) =>
  uses.length > 0 &&
  new Set(uses).size === uses.length &&
  uses.every((u) => datasetUses.includes(u));
export const textOk = (s: string, min = 1, max = 1500) => s.trim().length >= min && s.length <= max;
export function currentVersion(d: Dataset) {
  return d.versions.at(-1);
}
export function publishedVersions(d: Dataset) {
  return d.versions.filter((v) => v.status === 'Published');
}
export function projectAccess(d: Dataset, projects: DatasetProjectPort) {
  const p = d.projectId ? projects.get(d.projectId) : null;
  return p &&
    p.active &&
    p.owner.tenantId === d.owner.tenantId &&
    p.owner.workspaceId === d.owner.workspaceId
    ? p
    : null;
}
export function contextAllowed(a: DatasetActor, d: Dataset, projects: DatasetProjectPort) {
  if (!admitted(a) || !a.active || !a.owner) return false;
  if (d.visibility === 'project') {
    const p = projectAccess(d, projects);
    return !!p && sameScope(a.active, p.scope);
  }
  if (isOwnerContext(a, d)) return true;
  return (
    !institution(d.owner) &&
    ['public', 'community'].includes(d.visibility) &&
    a.owner.kind === 'personal'
  );
}
export function roleFor(
  a: DatasetActor,
  d: Dataset,
  projects: DatasetProjectPort,
): DatasetRole | null {
  if (!contextAllowed(a, d, projects)) return null;
  if (isOwnerContext(a, d) && d.ownerId === a.identityId && a.canCreate) return 'owner';
  const grant = d.grants.find((g) => g.identityId === a.identityId);
  if (grant) return grant.role;
  if (d.visibility === 'private' || d.visibility === 'institutional-private') return null;
  if (d.open && !d.archived && ['public', 'community', 'project'].includes(d.visibility))
    return 'contributor';
  return 'viewer';
}
export function canContribute(role: DatasetRole | null, d: Dataset) {
  return !d.archived && (role === 'owner' || role === 'contributor');
}
export function discoverable(a: DatasetActor, d: Dataset, projects: DatasetProjectPort) {
  if (d.visibility === 'public' && publishedVersions(d).length) return true;
  const role = roleFor(a, d, projects);
  if (role === 'owner' || (d.grants.some((g) => g.identityId === a.identityId) && role))
    return true;
  return (
    !!role &&
    ['public', 'community', 'project'].includes(d.visibility) &&
    (publishedVersions(d).length > 0 || (d.open && !d.archived))
  );
}
export function scopeFor(
  a: DatasetActor,
  d: Dataset,
  projects: DatasetProjectPort,
): DatasetScope | null {
  return a.active && roleFor(a, d, projects)
    ? {
        ...a.active,
        datasetId: d.id,
        ownerTenantId: d.owner.tenantId,
        ownerWorkspaceId: d.owner.workspaceId,
      }
    : null;
}
export function scopeValid(
  a: DatasetActor,
  d: Dataset,
  projects: DatasetProjectPort,
  s: DatasetScope,
) {
  return (
    !!scopeFor(a, d, projects) &&
    sameScope(a.active, s) &&
    s.datasetId === d.id &&
    s.ownerTenantId === d.owner.tenantId &&
    s.ownerWorkspaceId === d.owner.workspaceId
  );
}
export function summary(d: Dataset): DatasetSummary {
  const latest = currentVersion(d);
  const { id, name, description, category, language, kind, visibility, permittedUses, open } = d;
  return {
    id,
    name,
    description,
    category,
    language,
    kind,
    visibility,
    permittedUses: latest?.permittedUses ?? permittedUses,
    open: open && !d.archived,
    versionId: latest?.id ?? '',
    versionNumber: latest?.number ?? 0,
    recordCount: latest?.records.length ?? 0,
    status: d.archived ? 'Archived' : (latest?.status ?? 'Draft'),
  };
}
export function versionSummary(
  v: DatasetVersion,
  previous?: DatasetVersion,
): DatasetVersionSummary {
  const { id, number, previousId, summary, permittedUses, status, withdrawalReason } = v;
  return {
    id,
    number,
    previousId,
    summary,
    permittedUses,
    status,
    withdrawalReason,
    recordCount: v.records.length,
    changes: {
      added: v.records.filter((r) => !previous?.records.some((x) => x.id === r.id)).length,
      modified: v.records.filter((r) =>
        previous?.records.some((x) => x.id === r.id && x.contributionId !== r.contributionId),
      ).length,
      removed: previous?.records.filter((r) => !v.records.some((x) => x.id === r.id)).length ?? 0,
    },
  };
}
export function eligibleVisibilities(owner: ResearchOwner) {
  return institution(owner)
    ? (['institutional-private'] as const)
    : (['public', 'community', 'project', 'private'] as const);
}
export function validateDraft(d: DatasetDraft, a: DatasetActor, projects: DatasetProjectPort) {
  if (!a.owner || !a.canCreate || !admitted(a))
    return 'An admitted contributor and eligible workspace owner/administrator are required.';
  if (
    !textOk(d.name, 3, 100) ||
    !textOk(d.description, 10, 500) ||
    !textOk(d.language, 2, 80) ||
    !datasetCategories.includes(d.category) ||
    !datasetKinds.includes(d.kind) ||
    !datasetVisibilities.includes(d.visibility) ||
    !eligibleVisibilities(a.owner).some((v) => v === d.visibility) ||
    !validUses(d.permittedUses)
  )
    return 'Enter complete dataset metadata, permitted usage and eligible visibility.';
  if (d.visibility === 'project') {
    const p = projects.get(d.projectId);
    if (
      !p ||
      !p.active ||
      p.owner.tenantId !== a.owner.tenantId ||
      p.owner.workspaceId !== a.owner.workspaceId
    )
      return 'Choose an active project owned by this workspace.';
  } else if (d.projectId) return 'Only project-restricted datasets can designate a project.';
  if (['private', 'institutional-private'].includes(d.visibility) && d.open)
    return 'Private datasets cannot accept open community contributions.';
  return null;
}
export function validateExample(
  e: DatasetExample,
  allowed: DatasetUse[],
  operation: DatasetContribution['operation'] = 'add',
) {
  if (
    !textOk(e.input, 3, 1800) ||
    !textOk(e.output, operation === 'remove' ? 0 : 1, 1800) ||
    !textOk(e.explanation, 3, 1800) ||
    !textOk(e.source, 3, 300) ||
    !['original', 'authorized'].includes(e.rights) ||
    !validUses(e.permittedUses) ||
    !e.permittedUses.every((u) => allowed.includes(u))
  )
    return 'Provide a complete fictional example, explanation, source, rights declaration and permitted use.';
  return null;
}
export const normalized = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
export function duplicate(d: Dataset, c: DatasetContribution) {
  const input = normalized(c.example.input);
  return (
    (c.operation !== 'remove' &&
      !!currentVersion(d)?.records.some(
        (r) => r.id !== c.targetId && normalized(r.input) === input,
      )) ||
    d.contributions.some(
      (r) =>
        r.id !== c.id &&
        !r.includedIn &&
        ['Independent review', 'Approved'].includes(r.status) &&
        ((!!c.targetId && r.targetId === c.targetId) ||
          (c.operation !== 'remove' &&
            r.operation !== 'remove' &&
            normalized(r.example.input) === input)),
    )
  );
}
export function canReview(c: DatasetContribution, a: DatasetActor, role: DatasetRole | null) {
  return (
    role === 'reviewer' &&
    c.reviewerId === a.identityId &&
    c.authorId !== a.identityId &&
    c.status === 'Independent review'
  );
}
export function scopedContributions(d: Dataset, a: DatasetActor, role: DatasetRole | null) {
  if (!role) return [];
  return d.contributions.filter(
    (c) =>
      role === 'owner' ||
      c.authorId === a.identityId ||
      (role === 'reviewer' && c.reviewerId === a.identityId),
  );
}
export function eligibleReviewerGrants(d: Dataset, projects: DatasetProjectPort): DatasetGrant[] {
  const project = d.visibility === 'project' ? projectAccess(d, projects) : null;
  return d.grants.filter(
    (g) =>
      g.role === 'reviewer' &&
      (d.visibility !== 'project' || project?.reviewerIds.includes(g.identityId)),
  );
}
export function versionUsable(
  d: Dataset,
  v: DatasetVersion,
  purpose: DatasetUse,
  a: DatasetActor,
  p: DatasetProjectAccess,
) {
  if (
    d.archived ||
    v.status !== 'Published' ||
    !v.permittedUses.includes(purpose) ||
    !a.active ||
    !p.active ||
    !sameScope(a.active, p.scope) ||
    p.owner.tenantId !== p.scope.ownerTenantId ||
    p.owner.workspaceId !== p.scope.ownerWorkspaceId
  )
    return false;
  // Restricted data bindings can never widen access beyond the owning tenant/project.
  if (d.visibility === 'project')
    return (
      d.projectId === p.scope.projectId &&
      d.owner.tenantId === p.owner.tenantId &&
      d.owner.workspaceId === p.owner.workspaceId
    );
  if (d.visibility === 'private' || d.visibility === 'institutional-private')
    return (
      p.visibility === 'private' &&
      d.owner.tenantId === p.owner.tenantId &&
      d.owner.workspaceId === p.owner.workspaceId &&
      isOwnerContext(a, d)
    );
  if (d.visibility === 'public') return true; // Published public data may be used by authorized private projects for the declared purpose.
  if (institution(p.owner)) return false;
  return (
    ['public', 'community'].includes(d.visibility) &&
    (a.owner?.kind === 'personal' || isOwnerContext(a, d))
  );
}
