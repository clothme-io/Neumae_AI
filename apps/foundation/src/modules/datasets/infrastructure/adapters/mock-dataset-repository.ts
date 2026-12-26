import type {
  Dataset,
  DatasetCommand,
  DatasetContribution,
  DatasetExample,
  DatasetReference,
  DatasetVersion,
  DatasetRecord,
} from '@neumae/contracts';
import type {
  DatasetRepository,
  DatasetSnapshot,
  DatasetResult,
  DatasetDetail,
  DatasetLinkOption,
} from '../../application/ports/dataset-repository';
import {
  admitted,
  canContribute,
  canReview,
  currentVersion,
  discoverable,
  duplicate,
  eligibleReviewerGrants,
  normalized,
  publishedVersions,
  roleFor,
  sameScope,
  scopeFor,
  scopeValid,
  scopedContributions,
  summary,
  textOk,
  validateDraft,
  validateExample,
  versionLabel,
  versionSummary,
  versionUsable,
  type DatasetActor,
  type DatasetProjectPort,
} from '../../domain/dataset';
import { candidates, fixtures } from './fixtures';

const fail = (
  error = 'Dataset access is not available in this preview context.',
): DatasetResult => ({ ok: false, error });
const find = (s: DatasetSnapshot, id: string) => s.datasets.find((d) => d.id === id);
const save = (s: DatasetSnapshot, d: Dataset, message: string): DatasetResult => ({
  ok: true,
  snapshot: {
    ...s,
    datasets: s.datasets.some((x) => x.id === d.id)
      ? s.datasets.map((x) => (x.id === d.id ? d : x))
      : [d, ...s.datasets],
  },
  datasetId: d.id,
  message,
});
function event(
  c: DatasetContribution,
  a: DatasetActor,
  status: DatasetContribution['status'],
  note: string,
) {
  c.status = status;
  c.history.push({ actorId: a.identityId!, actorName: a.name, status, note });
}
function draftContribution(
  d: Dataset,
  a: DatasetActor,
  id: string,
  example: DatasetExample,
  operation: DatasetContribution['operation'] = 'add',
  targetId = '',
): DatasetContribution {
  return {
    id,
    datasetId: d.id,
    authorId: a.identityId!,
    authorName: a.name,
    operation,
    targetId,
    baseVersionId: currentVersion(d)?.id ?? '',
    example: structuredClone(example),
    reviewerId: '',
    status: 'Draft',
    includedIn: '',
    history: [
      {
        actorId: a.identityId!,
        actorName: a.name,
        status: 'Draft',
        note: 'Created fictional draft.',
      },
    ],
  };
}
function allowedRecord(d: Dataset, c: DatasetContribution) {
  const current = currentVersion(d);
  return (
    current?.status !== 'Withdrawn' &&
    c.baseVersionId === (current?.id ?? '') &&
    (c.operation === 'add' ? !c.targetId : !!current?.records.some((r) => r.id === c.targetId))
  );
}
function candidatesFor(d: Dataset, a: DatasetActor, p: DatasetProjectPort) {
  if (
    roleFor(a, d, p) !== 'owner' ||
    d.archived ||
    ['private', 'institutional-private'].includes(d.visibility)
  )
    return [];
  return candidates.filter(
    (c) =>
      c.id !== a.identityId &&
      !d.grants.some((g) => g.identityId === c.id) &&
      (d.visibility !== 'project' || p.get(d.projectId)?.reviewerIds.includes(c.id)),
  );
}
function execute(
  s: DatasetSnapshot,
  a: DatasetActor,
  p: DatasetProjectPort,
  c: DatasetCommand,
): DatasetResult {
  if (!admitted(a) || !a.active || !sameScope(a.active, c.scope) || !a.owner)
    return fail('Choose an admitted contributor and an eligible active workspace.');
  if (c.type === 'create') {
    const error = validateDraft(c.draft, a, p);
    if (error) return fail(error);
    if (find(s, c.id) || !textOk(c.id, 3, 100)) return fail('Dataset identifier already exists.');
    const d: Dataset = {
      ...structuredClone(c.draft),
      id: c.id,
      owner: { ...a.owner },
      ownerId: a.identityId!,
      grants: [],
      versions: [],
      contributions: [],
      archived: false,
    };
    return save(s, d, 'Created preview dataset. Add fictional examples in Knowledge Studio.');
  }
  if (c.type === 'link') {
    const project = p.get(c.scope.projectId),
      d = find(s, c.datasetId),
      v = d?.versions.find((v) => v.id === c.versionId);
    if (
      !project ||
      !sameScope(project.scope, c.scope) ||
      project.scope.ownerTenantId !== c.scope.ownerTenantId ||
      project.scope.ownerWorkspaceId !== c.scope.ownerWorkspaceId ||
      !project.writableExperimentIds.includes(c.experimentId) ||
      !d ||
      !v ||
      !discoverable(a, d, p) ||
      !versionUsable(d, v, c.purpose, a, project)
    )
      return fail(
        'Only an authorized published version may be selected for this draft experiment and permitted purpose.',
      );
    const prior = s.links
      .filter((l) => l.projectId === project.scope.projectId && l.experimentId === c.experimentId)
      .at(-1);
    if (prior?.datasetId === d.id && prior.versionId === v.id && prior.purpose === c.purpose)
      return fail('This exact version and purpose are already pinned.');
    const reference: DatasetReference = {
      datasetId: d.id,
      versionId: v.id,
      versionNumber: v.number,
      datasetName: d.name,
      purpose: c.purpose,
      projectId: project.scope.projectId,
      experimentId: c.experimentId,
      ownerTenantId: d.owner.tenantId,
      ownerWorkspaceId: d.owner.workspaceId,
    };
    return {
      ok: true,
      snapshot: { ...s, links: [...s.links, reference] },
      message: 'Pinned a published dataset version to this draft experiment.',
    };
  }
  const original = find(s, c.scope.datasetId);
  if (!original || !scopeValid(a, original, p, c.scope) || !discoverable(a, original, p))
    return fail();
  const d = structuredClone(original),
    role = roleFor(a, d, p),
    owner = role === 'owner',
    write = canContribute(role, d);
  if (d.archived && c.type !== 'settings' && c.type !== 'withdraw-version')
    return fail('Archived datasets are read-only.');
  const contribution = 'id' in c ? d.contributions.find((x) => x.id === c.id) : undefined;
  const author = contribution?.authorId === a.identityId;
  switch (c.type) {
    case 'draft': {
      if (!write || d.contributions.some((x) => x.id === c.id) || !textOk(c.id, 3, 100))
        return fail();
      const x = draftContribution(d, a, c.id, c.example, c.operation, c.targetId);
      if (!['add', 'replace', 'remove'].includes(c.operation) || !allowedRecord(d, x))
        return fail('Choose a record from the latest non-withdrawn version.');
      const error = validateExample(x.example, d.permittedUses, x.operation);
      if (error) return fail(error);
      d.contributions.push(x);
      return save(s, d, 'Saved fictional draft.');
    }
    case 'import': {
      if (
        !write ||
        !c.examples.length ||
        c.examples.length > 25 ||
        new Set(c.examples.map((e) => e.id)).size !== c.examples.length ||
        c.examples.some((e) => !textOk(e.id, 3, 100) || d.contributions.some((x) => x.id === e.id))
      )
        return fail('Import 1–25 distinct fictional rows.');
      const drafts = c.examples.map((e) => draftContribution(d, a, e.id, e.example));
      if (drafts.some((x) => !allowedRecord(d, x) || validateExample(x.example, d.permittedUses)))
        return fail(
          'Every imported example must have valid structure, source, rights and permitted use.',
        );
      d.contributions.push(...drafts);
      return save(
        s,
        d,
        'Created ' + drafts.length + ' local draft examples. Submit each for review.',
      );
    }
    case 'edit': {
      if (
        !write ||
        !contribution ||
        !author ||
        !['Draft', 'Changes requested'].includes(contribution.status) ||
        contribution.includedIn
      )
        return fail();
      const error = validateExample(c.example, d.permittedUses, contribution.operation);
      if (error) return fail(error);
      contribution.baseVersionId = currentVersion(d)?.id ?? '';
      if (!allowedRecord(d, contribution))
        return fail('Target record unavailable in current version.');
      contribution.example = structuredClone(c.example);
      contribution.reviewerId = '';
      event(contribution, a, 'Draft', 'Revised example against current version.');
      return save(s, d, 'Saved revised draft.');
    }
    case 'submit': {
      if (
        !write ||
        !contribution ||
        !author ||
        contribution.status !== 'Draft' ||
        !allowedRecord(d, contribution) ||
        validateExample(contribution.example, d.permittedUses, contribution.operation)
      )
        return fail('Complete a valid current-version draft first.');
      event(contribution, a, 'Submitted', 'Submitted for structural validation.');
      return save(s, d, 'Submitted preview contribution.');
    }
    case 'validate': {
      if (!contribution || !((author && write) || owner) || contribution.status !== 'Submitted')
        return fail();
      if (
        !allowedRecord(d, contribution) ||
        validateExample(contribution.example, d.permittedUses, contribution.operation) ||
        duplicate(d, contribution)
      ) {
        event(
          contribution,
          a,
          'Changes requested',
          'Structural check failed: stale baseline, incomplete evidence, duplicate input or conflicting revision.',
        );
        return save(s, d, 'Changes requested by structural validation.');
      }
      const eligible = eligibleReviewerGrants(d, p).filter(
        (g) => g.identityId !== contribution.authorId,
      );
      if (eligible.length === 1) contribution.reviewerId = eligible[0].identityId;
      event(
        contribution,
        a,
        'Independent review',
        'Structure checked. Accuracy, provenance and rights remain for independent review.',
      );
      return save(s, d, 'Structural validation complete. Independent review required.');
    }
    case 'assign': {
      if (
        !owner ||
        !contribution ||
        contribution.status !== 'Independent review' ||
        contribution.authorId === c.reviewerId ||
        !eligibleReviewerGrants(d, p).some((g) => g.identityId === c.reviewerId)
      )
        return fail('Assign a separate designated dataset reviewer.');
      contribution.reviewerId = c.reviewerId;
      event(contribution, a, 'Independent review', 'Assigned independent dataset reviewer.');
      return save(s, d, 'Assigned preview reviewer.');
    }
    case 'review': {
      if (
        !contribution ||
        !canReview(contribution, a, role) ||
        !eligibleReviewerGrants(d, p).some((g) => g.identityId === a.identityId) ||
        !['Approved', 'Changes requested', 'Rejected', 'Quarantined'].includes(c.decision) ||
        !textOk(c.note, 5, 1500)
      )
        return fail('Only the assigned independent reviewer can decide, with a reason.');
      if (
        c.decision === 'Approved' &&
        (!allowedRecord(d, contribution) ||
          validateExample(contribution.example, d.permittedUses, contribution.operation) ||
          duplicate(d, contribution))
      )
        return fail('Stale or conflicting examples cannot be approved.');
      event(contribution, a, c.decision, c.note);
      return save(s, d, 'Recorded independent preview decision: ' + c.decision + '.');
    }
    case 'withdraw': {
      if (
        !contribution ||
        !author ||
        contribution.includedIn ||
        !['Draft', 'Submitted', 'Independent review', 'Changes requested', 'Approved'].includes(
          contribution.status,
        )
      )
        return fail();
      event(contribution, a, 'Withdrawn', 'Contributor withdrew this unpublished submission.');
      return save(s, d, 'Withdrew unpublished contribution.');
    }
    case 'publish': {
      if (
        !owner ||
        !textOk(c.summary, 5, 400) ||
        !textOk(c.versionId, 3, 100) ||
        d.versions.some((v) => v.id === c.versionId)
      )
        return fail();
      const previous = currentVersion(d);
      if (previous?.status === 'Withdrawn')
        return fail(
          'A withdrawn baseline cannot be republished. A new independently reviewed remediation workflow is required.',
        );
      const approved = d.contributions.filter((x) => x.status === 'Approved' && !x.includedIn);
      if (
        !approved.length ||
        approved.some((x) => !allowedRecord(d, x) || !x.reviewerId || x.reviewerId === x.authorId)
      )
        return fail('Publish requires current-baseline independently approved contributions.');
      let records: DatasetRecord[] = structuredClone(previous?.records ?? []);
      for (const x of approved) {
        const target = x.targetId;
        if (x.operation !== 'add' && !records.some((r) => r.id === target))
          return fail('Conflicting revisions require separate review.');
        if (x.operation !== 'add') records = records.filter((r) => r.id !== target);
        if (x.operation !== 'remove') {
          if (records.some((r) => normalized(r.input) === normalized(x.example.input)))
            return fail('Duplicate approved inputs must be resolved before publication.');
          records.push({
            ...structuredClone(x.example),
            id: x.operation === 'replace' ? target : x.id + '-record',
            contributorId: x.authorId,
            contributorName: x.authorName,
            contributionId: x.id,
          });
        }
      }
      if (!records.length) return fail('A published version must contain at least one record.');
      const permittedUses = d.permittedUses.filter((u) =>
        records.every((r) => r.permittedUses.includes(u)),
      );
      if (!permittedUses.length)
        return fail('The approved records have no common permitted purpose.');
      const v: DatasetVersion = {
        id: c.versionId,
        number: (previous?.number ?? 0) + 1,
        previousId: previous?.id ?? '',
        summary: c.summary,
        records,
        contributionIds: approved.map((x) => x.id),
        permittedUses,
        status: 'Published',
        withdrawalReason: '',
      };
      d.versions.push(v);
      approved.forEach((x) => {
        x.includedIn = v.id;
      });
      d.contributions
        .filter((x) => !x.includedIn && ['Submitted', 'Independent review'].includes(x.status))
        .forEach((x) =>
          event(
            x,
            a,
            'Changes requested',
            'New version published. Rebase and resubmit for independent review.',
          ),
        );
      return save(s, d, 'Published fictional immutable ' + versionLabel(v.number) + '.');
    }
    case 'withdraw-version': {
      const v = d.versions.find((v) => v.id === c.versionId);
      if (!owner || !v || v.status !== 'Published' || !textOk(c.reason, 5, 1000))
        return fail('Only the owner can withdraw a version with a reason.');
      v.status = 'Withdrawn';
      v.withdrawalReason = c.reason;
      return save(
        s,
        d,
        'Withdrew version. Existing research references retain history but are no longer eligible for new use.',
      );
    }
    case 'grant-reviewer': {
      const candidate = candidatesFor(d, a, p).find((x) => x.id === c.identityId);
      if (!candidate) return fail('Reviewer grant unavailable in this context.');
      d.grants.push({ identityId: candidate.id, name: candidate.name, role: 'reviewer' });
      return save(s, d, 'Granted independent dataset reviewer role in this preview.');
    }
    case 'settings': {
      if (!owner || (c.open && ['private', 'institutional-private'].includes(d.visibility)))
        return fail();
      d.open = c.open;
      d.archived = c.archived;
      return save(s, d, 'Updated dataset settings.');
    }
  }
}
function detail(
  s: DatasetSnapshot,
  a: DatasetActor,
  p: DatasetProjectPort,
  id: string,
  versionId?: string,
): DatasetDetail | null {
  const d = find(s, id);
  if (!d || !discoverable(a, d, p)) return null;
  const role = roleFor(a, d, p),
    isPublic = d.visibility === 'public' && publishedVersions(d).length > 0;
  if (!role && !isPublic) return null;
  // Non-members receive only published metadata and public fictional records, never drafts.
  const allVersions = role
    ? d.versions
    : d.versions.filter((v) => v.status === 'Published' || v.status === 'Withdrawn');
  const selected = versionId ? allVersions.find((v) => v.id === versionId) : allVersions.at(-1);
  const records =
    selected?.status === 'Published' && (role || isPublic) ? structuredClone(selected.records) : [];
  const owner = role === 'owner';
  return {
    summary: summary(d),
    role,
    scope: scopeFor(a, d, p),
    ownerLabel: role ? d.owner.label : 'Public dataset',
    versions: allVersions
      .map((v) =>
        versionSummary(
          v,
          d.versions.find((prev) => prev.id === v.previousId),
        ),
      )
      .reverse(),
    records,
    contributions: structuredClone(scopedContributions(d, a, role)),
    reviewers: owner ? eligibleReviewerGrants(d, p) : [],
    draft: owner
      ? {
          name: d.name,
          description: d.description,
          category: d.category,
          language: d.language,
          kind: d.kind,
          visibility: d.visibility,
          projectId: d.projectId,
          permittedUses: d.permittedUses,
          open: d.open,
        }
      : null,
    canContribute: canContribute(role, d),
    canManage: owner,
    allowedUses: role ? [...d.permittedUses] : [],
    usage: role
      ? s.links
          .filter(
            (l, i) =>
              l.datasetId === d.id &&
              !s.links
                .slice(i + 1)
                .some((n) => n.projectId === l.projectId && n.experimentId === l.experimentId),
          )
          .flatMap((l) => {
            const project = p.get(l.projectId),
              v = d.versions.find((v) => v.id === l.versionId);
            if (!project || !project.experimentIds.includes(l.experimentId) || !v) return [];
            return [
              {
                projectId: l.projectId,
                projectName: project.name,
                experimentId: l.experimentId,
                versionId: v.id,
                versionNumber: v.number,
                purpose: l.purpose,
                usable: versionUsable(d, v, l.purpose, a, project),
                contributionIds: [
                  ...new Set([...v.contributionIds, ...v.records.map((r) => r.contributionId)]),
                ],
              },
            ];
          })
      : [],
  };
}
function options(
  s: DatasetSnapshot,
  a: DatasetActor,
  p: DatasetProjectPort,
  projectId: string,
  experimentId: string,
): DatasetLinkOption[] {
  const project = p.get(projectId);
  if (!project || !project.writableExperimentIds.includes(experimentId)) return [];
  return s.datasets.flatMap((d) =>
    discoverable(a, d, p)
      ? publishedVersions(d).flatMap((v) =>
          v.permittedUses
            .filter((use) => versionUsable(d, v, use, a, project))
            .map((purpose) => ({
              datasetId: d.id,
              versionId: v.id,
              label: d.name + ' · ' + versionLabel(v.number) + ' · ' + purpose,
              purpose,
            })),
        )
      : [],
  );
}
export const mockDatasetRepository: DatasetRepository = {
  initial: fixtures,
  directory: (s, a, p) => s.datasets.filter((d) => discoverable(a, d, p)).map(summary),
  mine: (s, a, p) =>
    s.datasets
      .filter(
        (d) =>
          discoverable(a, d, p) &&
          (roleFor(a, d, p) === 'owner' ||
            d.grants.some((g) => g.identityId === a.identityId) ||
            d.contributions.some((c) => c.authorId === a.identityId)),
      )
      .map(summary),
  detail,
  contributions: (s, a, p) =>
    s.datasets
      .filter((d) => discoverable(a, d, p))
      .flatMap((d) =>
        scopedContributions(d, a, roleFor(a, d, p)).filter((c) => c.authorId === a.identityId),
      ),
  reviews: (s, a, p) =>
    s.datasets
      .filter((d) => !d.archived && discoverable(a, d, p))
      .flatMap((d) =>
        scopedContributions(d, a, roleFor(a, d, p)).filter(
          (c) =>
            canReview(c, a, roleFor(a, d, p)) &&
            eligibleReviewerGrants(d, p).some((g) => g.identityId === a.identityId),
        ),
      ),
  candidates: (s, a, p, id) => {
    const d = find(s, id);
    return d ? candidatesFor(d, a, p) : [];
  },
  options,
  links: (s, a, p, projectId, experimentId) => {
    const project = p.get(projectId);
    if (!project || !project.experimentIds.includes(experimentId)) return [];
    return s.links
      .filter((l) => l.projectId === projectId && l.experimentId === experimentId)
      .map((reference) => {
        const d = find(s, reference.datasetId),
          v = d?.versions.find((v) => v.id === reference.versionId);
        return {
          reference: { ...reference },
          usable:
            !!d &&
            !!v &&
            discoverable(a, d, p) &&
            versionUsable(d, v, reference.purpose, a, project),
        };
      });
  },
  execute,
};
