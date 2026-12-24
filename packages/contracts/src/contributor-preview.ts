/** Synthetic contributor programme DTOs. Not an approved live API. */
export const contributorDisciplines = ['researcher', 'engineer', 'data-contributor'] as const;
export type ContributorDiscipline = (typeof contributorDisciplines)[number];
export const contributorStatuses = [
  'submitted',
  'under-review',
  'information-requested',
  'recommended',
  'accepted',
  'rejected',
  'withdrawn',
  'appeal-requested',
] as const;
export type ContributorStatus = (typeof contributorStatuses)[number];
export type ContributorLevel = 1 | 2 | 3 | 4 | 5;
export type ContributorDraft = Readonly<{
  disciplines: readonly ContributorDiscipline[];
  primary: ContributorDiscipline;
  expertise: Readonly<Partial<Record<ContributorDiscipline, string>>>;
  trackDetails: Readonly<Partial<Record<ContributorDiscipline, string>>>;
  background: string;
  evidence: string;
  interests: string;
  availability: string;
  collaboration: string;
  invitationCode: string;
  acknowledged: boolean;
  publicProfile: boolean;
}>;
export type ContributorScope = Readonly<{ identityId: string; programmeId: 'founding-preview' }>;
export type ContributorEvent = Readonly<{
  id: string;
  label: string;
  message?: string;
  visibility: 'applicant' | 'review';
}>;
export type ContributorApplication = Readonly<{
  id: string;
  identityId: string;
  displayName: string;
  draft: ContributorDraft;
  status: ContributorStatus;
  assignedTo?: string;
  decisionBy?: string;
  appealReview?: boolean;
  conflicts: readonly string[];
  recommendation?: Readonly<{ by: string; outcome: 'accepted' | 'rejected'; reason: string }>;
  events: readonly ContributorEvent[];
}>;
export type ApplicantView = Readonly<
  Pick<ContributorApplication, 'id' | 'displayName' | 'draft' | 'status' | 'events'>
>;
export type ContributorProfile = Readonly<{
  identityId: string;
  displayName: string;
  disciplines: readonly ContributorDiscipline[];
  primary: ContributorDiscipline;
  biography: string;
  expertise: string;
  level: ContributorLevel;
  founding: boolean;
  maintainer: boolean;
  publicProfile: boolean;
}>;
export type ContributorInvitation = Readonly<{
  id: string;
  email: string;
  discipline: ContributorDiscipline;
  code: string;
  status: 'draft' | 'revoked';
}>;
export type ContributorCommand =
  | { type: 'submit'; id: string; draft: ContributorDraft }
  | { type: 'respond'; id: string; message: string }
  | { type: 'withdraw'; id: string }
  | { type: 'appeal'; id: string; message: string }
  | { type: 'update-profile'; biography: string; publicProfile: boolean }
  | { type: 'assign'; id: string; reviewerId: string }
  | { type: 'recuse'; id: string }
  | { type: 'note' | 'request-information'; id: string; message: string }
  | { type: 'recommend' | 'decide'; id: string; outcome: 'accepted' | 'rejected'; message: string }
  | { type: 'invite'; id: string; email: string; discipline: ContributorDiscipline }
  | { type: 'revoke-invitation'; id: string };
