import type {
  Experiment,
  ResearchCommand,
  ResearchProject,
  ResearchRequest,
} from '@neumae/contracts';
import type {
  ResearchRepository,
  ResearchResult,
  ResearchSnapshot,
} from '../../application/ports/research-repository';
import {
  admitted,
  allowedRoles,
  canWrite,
  contextAllowed,
  defaultRole,
  discoverable,
  nextStages,
  ownerAllowsVisibility,
  roleFor,
  sameWorkspace,
  scopeFor,
  scopeValid,
  summary,
  validDisciplines,
  validateDraft,
  validateExperiment,
  type ResearchActor,
} from '../../domain/research';
import { validText } from '../../domain/contributors';
import { baselineModels, blankExperiment, candidates, initialResearch } from './research-fixtures';

const deny = (
  error = 'Project access is not available in this preview context.',
): ResearchResult => ({ ok: false, error });
const registered = (id: string) => candidates.find((c) => c.identityId === id);
const find = (s: ResearchSnapshot, id: string) => s.projects.find((p) => p.id === id);
function saved(
  s: ResearchSnapshot,
  p: ResearchProject,
  actor: ResearchActor,
  message: string,
): ResearchResult {
  p.activity = [{ actor: actor.identityId!, message }, ...p.activity];
  return {
    ok: true,
    snapshot: {
      projects: s.projects.some((v) => v.id === p.id)
        ? s.projects.map((v) => (v.id === p.id ? p : v))
        : [p, ...s.projects],
    },
    message,
    projectId: p.id,
  };
}
function transition(e: Experiment, stage: Experiment['stage'], actor: ResearchActor, note: string) {
  e.stage = stage;
  e.history.push({ actor: actor.identityId!, stage, note });
}
function execute(s: ResearchSnapshot, a: ResearchActor, c: ResearchCommand): ResearchResult {
  if (!admitted(a) || !sameWorkspace(a.active, c.scope) || !a.owner || !a.profile)
    return deny('Sign in as an accepted contributor in an eligible active workspace.');
  if (c.type === 'create') {
    if (!a.canCreate || find(s, c.id) || !validText(c.id, 3, 100))
      return deny(
        'Only an authorized owner or administrator can create a project in this workspace.',
      );
    const error = validateDraft(c.draft, baselineModels, a.owner);
    if (error) return deny(error);
    const d = c.draft;
    const p: ResearchProject = {
      id: c.id,
      name: d.name.trim(),
      description: d.description.trim(),
      category: d.category,
      visibility: d.visibility,
      baseline: baselineModels.find((m) => m.id === d.baselineId)!,
      disciplines: [...d.disciplines],
      status: 'active',
      owner: a.owner,
      objectives: d.objectives,
      hypothesis: d.hypothesis,
      evaluation: d.evaluation,
      members: [{ identityId: a.identityId!, name: a.name, role: 'lead' }],
      requests: [],
      tasks: [],
      experiments: [],
      discussions: [],
      documents: [],
      activity: [],
    };
    return saved(s, p, a, 'Created research project.');
  }
  const p0 = find(s, 'projectId' in c ? c.projectId : c.scope.projectId);
  if (!p0) return deny();
  const p: ResearchProject = structuredClone(p0);
  if (c.type === 'join' || c.type === 'respond-invitation') {
    if (
      p.status !== 'active' ||
      !discoverable(a, p) ||
      !contextAllowed(a, p) ||
      roleFor(a, p) ||
      p.visibility === 'private'
    )
      return deny();
    const existing = p.requests.find(
      (r) => r.identityId === a.identityId && r.status === 'pending',
    );
    if (c.type === 'join') {
      if (existing) return deny('A project request or invitation is already pending.');
      const r: ResearchRequest = {
        identityId: a.identityId!,
        name: a.name,
        role: defaultRole(a.profile),
        kind: 'request',
        status: 'pending',
      };
      p.requests.push(r);
      return saved(s, p, a, 'Requested project membership.');
    }
    if (
      !existing ||
      existing.kind !== 'invitation' ||
      !allowedRoles(a.profile.disciplines).includes(existing.role)
    )
      return deny();
    existing.status = c.accept ? 'accepted' : 'declined';
    if (c.accept) p.members.push({ identityId: a.identityId!, name: a.name, role: existing.role });
    return saved(
      s,
      p,
      a,
      c.accept ? 'Accepted project invitation.' : 'Declined project invitation.',
    );
  }
  if (!scopeValid(a, p, c.scope)) return deny();
  const role = roleFor(a, p);
  if (p.status === 'archived' && c.type !== 'settings')
    return deny('Archived projects are read-only.');
  const writes = canWrite(role);
  const task = 'id' in c ? p.tasks.find((t) => t.id === c.id) : undefined;
  const e = 'id' in c ? p.experiments.find((e) => e.id === c.id) : undefined;
  const author = !!e && e.author === a.identityId && writes;
  switch (c.type) {
    case 'invite': {
      const target = registered(c.identityId);
      if (
        role !== 'lead' ||
        p.visibility === 'private' ||
        !target ||
        !allowedRoles(target.disciplines).includes(c.role) ||
        p.members.some((m) => m.identityId === c.identityId) ||
        p.requests.some((r) => r.identityId === c.identityId && r.status === 'pending')
      )
        return deny('Invitation unavailable for this project or contributor.');
      p.requests.push({
        identityId: target.identityId,
        name: target.name,
        role: c.role,
        kind: 'invitation',
        status: 'pending',
      });
      return saved(s, p, a, 'Created a preview project invitation.');
    }
    case 'decide-request': {
      const r = p.requests.find(
        (r) => r.identityId === c.identityId && r.kind === 'request' && r.status === 'pending',
      );
      const target = registered(c.identityId);
      if (
        role !== 'lead' ||
        !r ||
        !target ||
        !allowedRoles(target.disciplines).includes(c.role) ||
        p.visibility === 'private'
      )
        return deny();
      r.status = c.accept ? 'accepted' : 'declined';
      r.role = c.role;
      if (c.accept) p.members.push({ identityId: r.identityId, name: r.name, role: c.role });
      return saved(
        s,
        p,
        a,
        c.accept ? 'Approved project membership.' : 'Declined project membership request.',
      );
    }
    case 'create-task': {
      const t = c.task;
      if (
        !writes ||
        p.tasks.some((v) => v.id === t.id) ||
        !validText(t.title, 3, 100) ||
        !validText(t.description, 3, 1500) ||
        !['Low', 'Normal', 'High'].includes(t.priority) ||
        (t.assignee && !p.members.some((m) => m.identityId === t.assignee && canWrite(m.role))) ||
        (t.experimentId && !p.experiments.some((e) => e.id === t.experimentId))
      )
        return deny('Provide valid task details and a project-scoped assignee or experiment.');
      p.tasks.push({ ...t, status: 'To do' });
      return saved(s, p, a, 'Created task: ' + t.title);
    }
    case 'task-status':
      if (
        !task ||
        !writes ||
        (role !== 'lead' && task.assignee !== a.identityId) ||
        !['To do', 'In progress', 'Done'].includes(c.status)
      )
        return deny('Only the assignee or project lead can change this task.');
      task.status = c.status;
      return saved(s, p, a, 'Updated task: ' + task.title + ' — ' + c.status);
    case 'discussion':
      if (
        role === 'observer' ||
        !validText(c.title, 3, 100) ||
        !validText(c.body, 3, 1500) ||
        p.discussions.some((d) => d.id === c.id)
      )
        return deny('Enter a discussion title and message.');
      p.discussions.push({
        id: c.id,
        title: c.title,
        body: c.body,
        author: a.identityId!,
        replies: [],
      });
      return saved(s, p, a, 'Started discussion: ' + c.title);
    case 'reply': {
      const d = p.discussions.find((d) => d.id === c.id);
      if (role === 'observer' || !d || !validText(c.body, 3, 1500))
        return deny('Enter a reply to a project discussion.');
      d.replies.push({ body: c.body, author: a.identityId! });
      return saved(s, p, a, 'Replied to ' + d.title);
    }
    case 'document':
      if (
        !writes ||
        !validText(c.title, 3, 100) ||
        !validText(c.body, 3, 5000) ||
        p.documents.some((d) => d.id === c.id)
      )
        return deny('Enter a document title and text.');
      p.documents.push({
        id: c.id,
        title: c.title,
        revisions: [{ body: c.body, author: a.identityId!, revision: 1 }],
      });
      return saved(s, p, a, 'Created document: ' + c.title);
    case 'revise-document': {
      const d = p.documents.find((d) => d.id === c.id);
      if (!writes || !d || !validText(c.body, 3, 5000)) return deny('Enter revised document text.');
      d.revisions.push({ body: c.body, author: a.identityId!, revision: d.revisions.length + 1 });
      return saved(s, p, a, 'Revised document: ' + d.title);
    }
    case 'experiment': {
      if (!writes || p.experiments.some((v) => v.id === c.id)) return deny();
      const error = validateExperiment(c.draft, p, a.identityId!);
      if (error) return deny(error);
      p.experiments.push({
        ...blankExperiment(c.id, c.draft.title, c.draft.hypothesis, p.baseline, a.identityId!),
        ...c.draft,
        history: [
          { actor: a.identityId!, stage: 'Draft', note: 'Created synthetic experiment record.' },
        ],
      });
      return saved(s, p, a, 'Created experiment: ' + c.draft.title);
    }
    case 'methodology': {
      if (!e || !author || e.stage !== 'Draft') return deny();
      const error = validateExperiment(c.draft, p, a.identityId!);
      if (error) return deny(error);
      Object.assign(e, c.draft);
      return saved(s, p, a, 'Updated experimental methodology.');
    }
    case 'results': {
      if (!e || !author || e.stage !== 'Exploration authorized')
        return deny(
          'Results can only be recorded by the author after preview methodology authorization.',
        );
      const r = c.results;
      if (
        ![r.baselineValue, r.candidateValue].every(
          (v) => validText(v, 1, 40) && Number.isFinite(Number(v)),
        ) ||
        ![r.results, r.limitations, r.reproduction].every((v) => validText(v, 3, 1500))
      )
        return deny(
          'Enter finite comparative metrics, results, limitations and reproducibility notes.',
        );
      Object.assign(e, r);
      transition(e, 'Results recorded', a, 'Recorded synthetic comparison; no execution occurred.');
      return saved(s, p, a, 'Recorded synthetic experimental results.');
    }
    case 'advance':
      if (!e || !nextStages(e, a, role).includes(c.next) || !validText(c.note, 3, 1500))
        return deny('This transition requires the assigned role, completed evidence and a reason.');
      transition(e, c.next, a, c.note);
      return saved(s, p, a, 'Experiment ' + e.title + ' → ' + c.next);
    case 'settings':
      if (
        role !== 'lead' ||
        !ownerAllowsVisibility(p.owner, c.visibility) ||
        !['public', 'community', 'private'].includes(c.visibility) ||
        !validDisciplines(c.disciplines) ||
        !['active', 'archived'].includes(c.status)
      )
        return deny();
      // A visibility change cannot silently strand external members or disclose private metadata.
      if (
        c.visibility !== p.visibility &&
        (c.visibility === 'private' || p.visibility === 'private')
      )
        return deny(
          'Private visibility is set at creation. Migration and membership review require a separate future workflow.',
        );
      p.visibility = c.visibility;
      p.disciplines = [...c.disciplines];
      p.status = c.status;
      return saved(s, p, a, 'Updated project settings.');
  }
}
export const mockResearchRepository: ResearchRepository = {
  initial: () => ({ projects: initialResearch() }),
  models: baselineModels,
  directory: (s, a) => s.projects.filter((p) => discoverable(a, p)).map(summary),
  mine: (s, a) =>
    s.projects
      .filter(
        (p) =>
          !!roleFor(a, p) ||
          (discoverable(a, p) &&
            contextAllowed(a, p) &&
            p.requests.some((r) => r.identityId === a.identityId && r.status === 'pending')),
      )
      .map(summary),
  detail: (s, a, id) => {
    const p = find(s, id);
    if (!p) return null;
    const scope = scopeFor(a, p),
      role = roleFor(a, p);
    return scope && role ? { scope, role, project: structuredClone(p) } : null;
  },
  canJoin: (s, a, id) => {
    const p = find(s, id);
    return (
      !!p &&
      p.status === 'active' &&
      p.visibility !== 'private' &&
      discoverable(a, p) &&
      contextAllowed(a, p) &&
      !roleFor(a, p)
    );
  },
  request: (s, a, id) => {
    const p = find(s, id);
    return p && discoverable(a, p) && contextAllowed(a, p)
      ? (p.requests.find((r) => r.identityId === a.identityId && r.status === 'pending') ?? null)
      : null;
  },
  candidates: (s, a, id) => {
    const p = find(s, id);
    return p && p.visibility !== 'private' && roleFor(a, p) === 'lead'
      ? candidates.filter(
          (c) =>
            !p.members.some((m) => m.identityId === c.identityId) &&
            !p.requests.some((r) => r.identityId === c.identityId && r.status === 'pending'),
        )
      : [];
  },
  execute,
};
