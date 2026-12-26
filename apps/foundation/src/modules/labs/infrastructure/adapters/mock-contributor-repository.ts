import type {
  ApplicantView,
  ContributorApplication,
  ContributorCommand,
  ContributorDraft,
  ContributorEvent,
  ContributorProfile,
  ContributorScope,
  ContributorStatus,
} from '@neumae/contracts';
import type {
  ContributorRepository,
  ContributorResult,
  ContributorSnapshot,
} from '../../application/ports/contributor-repository';
import {
  canDecideRecord,
  canReviewRecord,
  canWithdraw,
  canWorkRecord,
  isDiscipline,
  isOpen,
  newDraft,
  programmeId,
  reviewer,
  reviewTeam,
  validateDraft,
  validText,
} from '../../domain/contributors';

function sampleDraft(primary: ContributorDraft['primary']): ContributorDraft {
  return {
    ...newDraft(primary),
    background: 'Fictional independent experience and community practice.',
    interests: 'Improve useful and reproducible intelligence.',
    evidence: 'Synthetic portfolio reference; no real evidence.',
    acknowledged: true,
  };
}
function event(
  label: string,
  visibility: ContributorEvent['visibility'] = 'applicant',
  message?: string,
  id = label,
): ContributorEvent {
  return { id, label, visibility, message };
}
function sample(
  id: string,
  identityId: string,
  displayName: string,
  primary: ContributorDraft['primary'],
  status: ContributorStatus,
): ContributorApplication {
  return {
    id,
    identityId,
    displayName,
    draft: sampleDraft(primary),
    status,
    conflicts: [],
    events: [event('Application submitted')],
  };
}
function profileFor(record: ContributorApplication): ContributorProfile {
  return {
    identityId: record.identityId,
    displayName: record.displayName,
    disciplines: record.draft.disciplines,
    primary: record.draft.primary,
    biography: record.draft.background,
    expertise: record.draft.disciplines
      .map((d) => record.draft.expertise[d])
      .filter(Boolean)
      .join(', '),
    level: 1,
    founding: false,
    maintainer: false,
    publicProfile: record.draft.publicProfile,
  };
}
function initial(): ContributorSnapshot {
  const accepted = sample('FC-064', 'jordan', 'Jordan Lee', 'data-contributor', 'accepted');
  const engineer = sample('FC-067', 'casey', 'Casey Chen', 'engineer', 'accepted');
  const researcher = sample('FC-068', 'riley', 'Riley Park', 'researcher', 'accepted');
  return {
    applications: [
      { ...engineer, events: [...engineer.events, event('Accepted')] },
      { ...researcher, events: [...researcher.events, event('Accepted')] },
      { ...sample('FC-061', 'avery', 'Avery Singh', 'researcher', 'submitted') },
      {
        ...sample('FC-062', 'morgan', 'Morgan Ellis', 'engineer', 'under-review'),
        assignedTo: 'casey',
      },
      {
        ...sample('FC-063', 'sam', 'Sam Rivera', 'data-contributor', 'recommended'),
        assignedTo: 'riley',
        recommendation: {
          by: 'riley',
          outcome: 'accepted',
          reason: 'Fictional documentation reviewed.',
        },
      },
      {
        ...accepted,
        events: [
          ...accepted.events,
          event('Accepted', 'applicant', 'Illustrative admission only.'),
        ],
      },
      {
        ...sample('FC-065', 'taylor', 'Taylor Reed', 'researcher', 'information-requested'),
        assignedTo: 'casey',
        events: [
          event('Application submitted'),
          event(
            'Additional information requested',
            'applicant',
            'Please describe a fictional research example.',
          ),
        ],
      },
      {
        ...sample('FC-066', 'drew', 'Drew Kim', 'engineer', 'rejected'),
        decisionBy: 'former-reviewer',
        events: [
          event('Application submitted'),
          event('Not accepted', 'applicant', 'Example decision; appeal pathway available.'),
        ],
      },
    ],
    profiles: [
      { ...profileFor(accepted), founding: true, level: 2 },
      { ...profileFor(engineer), level: 1 },
      { ...profileFor(researcher), level: 2 },
    ],
    invitations: [
      {
        id: 'invite-demo',
        email: 'alex@example.test',
        discipline: 'researcher',
        code: 'FOUNDING-DEMO',
        status: 'draft',
      },
    ],
  };
}
const fail = (error: string): ContributorResult => ({ ok: false, error });
const ok = (snapshot: ContributorSnapshot, message: string): ContributorResult => ({
  ok: true,
  snapshot,
  message,
});
function current(snapshot: ContributorSnapshot, scope: ContributorScope | null) {
  return scope?.programmeId === programmeId
    ? snapshot.applications.find((r) => r.identityId === scope.identityId)
    : undefined;
}
function applicant(
  snapshot: ContributorSnapshot,
  scope: ContributorScope | null,
): ApplicantView | null {
  const record = current(snapshot, scope);
  if (!record) return null;
  return {
    id: record.id,
    displayName: record.displayName,
    draft: record.draft,
    status: record.status,
    events: record.events.filter((e) => e.visibility === 'applicant'),
  };
}
function updateRecord(
  snapshot: ContributorSnapshot,
  record: ContributorApplication,
  patch: Partial<ContributorApplication>,
  label: string,
  visibility: ContributorEvent['visibility'],
  message?: string,
): ContributorResult {
  const next = {
    ...record,
    ...patch,
    events: [
      ...record.events,
      event(label, visibility, message, record.id + '-' + record.events.length),
    ],
  };
  return ok(
    {
      ...snapshot,
      applications: snapshot.applications.map((r) => (r.id === record.id ? next : r)),
      profiles:
        next.status === 'accepted' &&
        !snapshot.profiles.some((p) => p.identityId === next.identityId)
          ? [...snapshot.profiles, profileFor(next)]
          : snapshot.profiles,
    },
    label + ' locally.',
  );
}
function execute(
  snapshot: ContributorSnapshot,
  scope: ContributorScope | null,
  displayName: string,
  command: ContributorCommand,
): ContributorResult {
  if (!scope || scope.programmeId !== programmeId)
    return fail('Start a fictional programme session first.');
  const own = current(snapshot, scope);
  if (command.type === 'submit') {
    if (own) return fail('You already have an application in this preview.');
    const error = validateDraft(command.draft);
    if (error) return fail(error);
    if (
      command.draft.invitationCode &&
      !snapshot.invitations.some(
        (i) =>
          i.code === command.draft.invitationCode &&
          i.email === scope.identityId + '@example.test' &&
          i.status === 'draft',
      )
    )
      return fail(
        'That invitation is unavailable to this fictional identity. You can apply without an invitation.',
      );
    if (!command.id || snapshot.applications.some((r) => r.id === command.id))
      return fail('Duplicate application reference.');
    return ok(
      {
        ...snapshot,
        applications: [
          ...snapshot.applications,
          {
            id: command.id,
            identityId: scope.identityId,
            displayName,
            draft: command.draft,
            status: 'submitted',
            conflicts: [],
            events: [
              event(
                'Application submitted',
                'applicant',
                'This is a fictional application; no message was sent.',
              ),
            ],
          },
        ],
      },
      'Application submitted locally.',
    );
  }
  if (command.type === 'update-profile') {
    const profile = snapshot.profiles.find((p) => p.identityId === scope.identityId);
    if (!profile) return fail('Contributor profile unavailable.');
    if (!validText(command.biography, 3, 600))
      return fail('Enter a fictional biography of 3–600 characters.');
    return ok(
      {
        ...snapshot,
        profiles: snapshot.profiles.map((p) =>
          p.identityId === scope.identityId
            ? { ...p, biography: command.biography, publicProfile: command.publicProfile }
            : p,
        ),
      },
      'Profile preferences saved locally.',
    );
  }
  if (command.type === 'respond' || command.type === 'withdraw' || command.type === 'appeal') {
    if (!own || own.id !== command.id) return fail('Application unavailable for this identity.');
    if (command.type === 'withdraw')
      return canWithdraw(own.status)
        ? updateRecord(snapshot, own, { status: 'withdrawn' }, 'Application withdrawn', 'applicant')
        : fail('This application cannot be withdrawn.');
    if (!validText(command.message)) return fail('Enter a fictional message of 3–600 characters.');
    if (command.type === 'respond' && own.status === 'information-requested')
      return updateRecord(
        snapshot,
        own,
        { status: 'under-review' },
        'Additional information supplied',
        'applicant',
        command.message,
      );
    if (command.type === 'appeal' && own.status === 'rejected')
      return updateRecord(
        snapshot,
        own,
        {
          status: 'appeal-requested',
          assignedTo: undefined,
          recommendation: undefined,
          appealReview: true,
        },
        'Appeal requested',
        'applicant',
        command.message,
      );
    return fail('This action is unavailable in the current status.');
  }
  if (!reviewer(scope)) return fail('Independent programme review access is required.');
  if (command.type === 'invite') {
    if (!/^[a-z0-9._+-]+@example\.test$/i.test(command.email) || !isDiscipline(command.discipline))
      return fail('Use a fictional @example.test address and a valid track.');
    if (snapshot.invitations.some((i) => i.email === command.email && i.status === 'draft'))
      return fail('A draft invitation already exists.');
    if (!command.id || snapshot.invitations.some((i) => i.id === command.id))
      return fail('Duplicate invitation reference.');
    return ok(
      {
        ...snapshot,
        invitations: [
          ...snapshot.invitations,
          {
            id: command.id,
            email: command.email,
            discipline: command.discipline,
            code: 'FC-' + command.id.slice(0, 8).toUpperCase(),
            status: 'draft',
          },
        ],
      },
      'Draft invitation created. No email was sent.',
    );
  }
  if (command.type === 'revoke-invitation') {
    if (!snapshot.invitations.some((i) => i.id === command.id && i.status === 'draft'))
      return fail('Invitation unavailable.');
    return ok(
      {
        ...snapshot,
        invitations: snapshot.invitations.map((i) =>
          i.id === command.id ? { ...i, status: 'revoked' } : i,
        ),
      },
      'Draft invitation revoked.',
    );
  }
  const record = snapshot.applications.find((r) => r.id === command.id);
  if (!record || !canReviewRecord(scope, record) || !isOpen(record.status))
    return fail('Application is unavailable for this reviewer or closed.');
  if (command.type === 'recuse')
    return updateRecord(
      snapshot,
      record,
      {
        conflicts: [...record.conflicts, scope.identityId],
        assignedTo: record.assignedTo === scope.identityId ? undefined : record.assignedTo,
        ...(record.recommendation?.by === scope.identityId
          ? { status: 'under-review', recommendation: undefined }
          : {}),
      },
      'Conflict disclosed',
      'review',
    );
  if (command.type === 'assign') {
    if (
      !['submitted', 'under-review', 'appeal-requested'].includes(record.status) ||
      !reviewTeam.some((r) => r.id === command.reviewerId) ||
      command.reviewerId === record.identityId ||
      record.conflicts.includes(command.reviewerId) ||
      (record.appealReview && record.decisionBy === command.reviewerId)
    )
      return fail('Choose an eligible reviewer for an open application.');
    return updateRecord(
      snapshot,
      record,
      { assignedTo: command.reviewerId, status: 'under-review' },
      'Reviewer assigned',
      'review',
    );
  }
  if (command.type === 'decide') {
    if (!canDecideRecord(scope, record))
      return fail('An independent admission decision requires another reviewer’s recommendation.');
    if (!validText(command.message))
      return fail('Record a fictional applicant-facing decision rationale.');
    return updateRecord(
      snapshot,
      record,
      { status: command.outcome, decisionBy: scope.identityId, appealReview: false },
      command.outcome === 'accepted' ? 'Accepted' : 'Not accepted',
      'applicant',
      command.message,
    );
  }
  if (!canWorkRecord(scope, record) || record.status !== 'under-review')
    return fail('Only the assigned reviewer may act during review.');
  if (!validText(command.message)) return fail('Write a fictional note of 3–600 characters.');
  if (command.type === 'note')
    return updateRecord(snapshot, record, {}, 'Review note recorded', 'review', command.message);
  if (command.type === 'request-information')
    return updateRecord(
      snapshot,
      record,
      { status: 'information-requested' },
      'Additional information requested',
      'applicant',
      command.message,
    );
  if (command.type === 'recommend')
    return updateRecord(
      snapshot,
      record,
      {
        status: 'recommended',
        recommendation: { by: scope.identityId, outcome: command.outcome, reason: command.message },
      },
      'Review recommendation recorded',
      'review',
    );
  return fail('Unavailable action.');
}
export const mockContributorRepository: ContributorRepository = {
  initial,
  applicant,
  profile: (snapshot, scope) =>
    scope?.programmeId === programmeId
      ? (snapshot.profiles.find((p) => p.identityId === scope.identityId) ?? null)
      : null,
  queue: (snapshot, scope) =>
    reviewer(scope) ? snapshot.applications.filter((r) => canReviewRecord(scope, r)) : [],
  invitations: (snapshot, scope) => (reviewer(scope) ? snapshot.invitations : []),
  execute,
};
