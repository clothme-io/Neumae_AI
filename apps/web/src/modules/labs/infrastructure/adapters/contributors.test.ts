import { describe, expect, test } from 'vitest';
import type { ContributorCommand, ContributorDraft, ContributorScope } from '@neumae/contracts';
import type { ContributorSnapshot } from '../../application/ports/contributor-repository';
import { newDraft, selectDiscipline, validateDraft, programmeId } from '../../domain/contributors';
import { mockContributorRepository as repo } from './mock-contributor-repository';
const scope = (identityId: string): ContributorScope => ({ identityId, programmeId });
const validDraft = (
  primary: ContributorDraft['primary'] = 'data-contributor',
): ContributorDraft => ({
  ...newDraft(primary),
  background: 'Fictional subject expertise',
  interests: 'Validate example datasets',
  acknowledged: true,
});
function execute(s: ContributorSnapshot, identity: string, command: ContributorCommand) {
  const result = repo.execute(s, scope(identity), identity, command);
  if (!result.ok) throw Error(result.error);
  return result.snapshot;
}
describe('contributor programme workflow', () => {
  test('validates all three disciplines, data-only evidence optional, and multiple tracks', () => {
    for (const d of ['researcher', 'engineer', 'data-contributor'] as const)
      expect(validateDraft(validDraft(d))).toBeNull();
    const combined = selectDiscipline(validDraft(), 'researcher');
    expect(combined.disciplines).toEqual(['data-contributor', 'researcher']);
    expect(validateDraft(combined)).toBeNull();
    const removed = selectDiscipline(combined, 'data-contributor');
    expect(removed.primary).toBe('researcher');
    expect(validateDraft({ ...removed, acknowledged: false })).not.toBeNull();
    expect(validateDraft({ ...removed, background: '' })).not.toBeNull();
  });
  test('applicant scope, duplicate, invitation validation and no membership upon submission', () => {
    const start = repo.initial();
    expect(repo.applicant(start, scope('alex'))).toBeNull();
    const draft = { ...validDraft(), invitationCode: 'FOUNDING-DEMO' };
    const next = execute(start, 'alex', { type: 'submit', id: 'FC-TEST', draft });
    expect(repo.applicant(next, scope('alex'))?.status).toBe('submitted');
    expect(repo.applicant(next, scope('jordan'))?.id).toBe('FC-064');
    expect(repo.profile(next, scope('alex'))).toBeNull();
    expect(
      repo.execute(next, scope('alex'), 'Alex', { type: 'submit', id: 'other', draft }).ok,
    ).toBe(false);
    expect(
      repo.execute(start, scope('taylor'), 'Taylor', { type: 'submit', id: 'inv', draft }).ok,
    ).toBe(false);
    expect(
      repo.execute(start, scope('alex'), 'Alex', {
        type: 'submit',
        id: 'inv',
        draft: { ...draft, invitationCode: 'BAD' },
      }).ok,
    ).toBe(false);
    expect(repo.execute(start, null, 'Guest', { type: 'submit', id: 'guest', draft }).ok).toBe(
      false,
    );
  });
  test('independent recommendation, decision and scoped profile', () => {
    let s = repo.initial();
    s = execute(s, 'alex', { type: 'submit', id: 'FC-X', draft: validDraft() });
    expect(repo.queue(s, scope('alex'))).toEqual([]);
    expect(
      repo.execute(s, scope('alex'), 'Alex', { type: 'assign', id: 'FC-X', reviewerId: 'casey' })
        .ok,
    ).toBe(false);
    s = execute(s, 'casey', { type: 'assign', id: 'FC-X', reviewerId: 'casey' });
    s = execute(s, 'casey', { type: 'note', id: 'FC-X', message: 'Confidential example note' });
    expect(
      repo
        .applicant(s, scope('alex'))
        ?.events.some((e) => e.message === 'Confidential example note'),
    ).toBe(false);
    s = execute(s, 'casey', {
      type: 'recommend',
      id: 'FC-X',
      outcome: 'accepted',
      message: 'Fictional review complete',
    });
    expect(repo.profile(s, scope('alex'))).toBeNull();
    expect(
      repo.execute(s, scope('casey'), 'Casey', {
        type: 'decide',
        id: 'FC-X',
        outcome: 'accepted',
        message: 'Bad self approval',
      }).ok,
    ).toBe(false);
    s = execute(s, 'riley', {
      type: 'decide',
      id: 'FC-X',
      outcome: 'accepted',
      message: 'Independent example decision',
    });
    expect(repo.applicant(s, scope('alex'))?.status).toBe('accepted');
    const p = repo.profile(s, scope('alex'));
    expect(p?.level).toBe(1);
    expect(p?.founding).toBe(false);
    expect(p?.maintainer).toBe(false);
    expect(p).not.toHaveProperty('evidence');
    expect(repo.execute(s, scope('alex'), 'Alex', { type: 'withdraw', id: 'FC-X' }).ok).toBe(false);
  });
  test('request information, response, withdrawal and appeal', () => {
    let s = repo.initial();
    s = execute(s, 'taylor', { type: 'respond', id: 'FC-065', message: 'Example research detail' });
    expect(repo.applicant(s, scope('taylor'))?.status).toBe('under-review');
    s = execute(s, 'casey', {
      type: 'request-information',
      id: 'FC-065',
      message: 'Provide an example clarification',
    });
    expect(repo.applicant(s, scope('taylor'))?.status).toBe('information-requested');
    expect(
      repo.execute(s, scope('alex'), 'Alex', {
        type: 'respond',
        id: 'FC-065',
        message: 'Cross-scope attempt',
      }).ok,
    ).toBe(false);
    s = execute(s, 'taylor', { type: 'withdraw', id: 'FC-065' });
    expect(repo.applicant(s, scope('taylor'))?.status).toBe('withdrawn');
    s = execute(s, 'drew', {
      type: 'appeal',
      id: 'FC-066',
      message: 'Review fictional evidence again',
    });
    expect(repo.applicant(s, scope('drew'))?.status).toBe('appeal-requested');
    expect(
      repo.execute(s, scope('drew'), 'Drew', {
        type: 'appeal',
        id: 'FC-066',
        message: 'Duplicate appeal',
      }).ok,
    ).toBe(false);
  });
  test('conflict removes record access and a nonassigned reviewer cannot change assessment', () => {
    let s = repo.initial();
    expect(
      repo.execute(s, scope('riley'), 'Riley', {
        type: 'note',
        id: 'FC-062',
        message: 'Not assigned',
      }).ok,
    ).toBe(false);
    s = execute(s, 'casey', { type: 'recuse', id: 'FC-062' });
    expect(repo.queue(s, scope('casey')).find((r) => r.id === 'FC-062')).toBeUndefined();
    expect(
      repo.execute(s, scope('riley'), 'Riley', {
        type: 'assign',
        id: 'FC-062',
        reviewerId: 'casey',
      }).ok,
    ).toBe(false);
    s = execute(s, 'riley', { type: 'assign', id: 'FC-062', reviewerId: 'riley' });
    expect(repo.queue(s, scope('riley')).find((r) => r.id === 'FC-062')?.assignedTo).toBe('riley');
    expect(repo.queue(s, scope('casey')).some((r) => r.identityId === 'casey')).toBe(false);
  });
  test('profile controls and invitation draft authorization', () => {
    let s = repo.initial();
    expect(
      repo.execute(s, scope('alex'), 'Alex', {
        type: 'invite',
        id: 'x',
        email: 'demo@example.test',
        discipline: 'engineer',
      }).ok,
    ).toBe(false);
    expect(
      repo.execute(s, scope('casey'), 'Casey', {
        type: 'invite',
        id: 'x',
        email: 'someone@example.com',
        discipline: 'engineer',
      }).ok,
    ).toBe(false);
    s = execute(s, 'casey', {
      type: 'invite',
      id: 'demo-invitation',
      email: 'engineer@example.test',
      discipline: 'engineer',
    });
    expect(repo.invitations(s, scope('alex'))).toEqual([]);
    expect(
      repo.invitations(s, scope('casey')).find((i) => i.id === 'demo-invitation')?.status,
    ).toBe('draft');
    s = execute(s, 'casey', { type: 'revoke-invitation', id: 'demo-invitation' });
    expect(
      repo.invitations(s, scope('casey')).find((i) => i.id === 'demo-invitation')?.status,
    ).toBe('revoked');
    s = execute(s, 'jordan', {
      type: 'update-profile',
      biography: 'Fictional updated biography',
      publicProfile: true,
    });
    expect(repo.profile(s, scope('jordan'))?.biography).toBe('Fictional updated biography');
    expect(repo.profile(s, scope('alex'))).toBeNull();
  });
});
