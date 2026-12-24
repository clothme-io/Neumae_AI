import type {
  ApplicantView,
  ContributorApplication,
  ContributorCommand,
  ContributorInvitation,
  ContributorProfile,
  ContributorScope,
} from '@neumae/contracts';
export type ContributorSnapshot = Readonly<{
  applications: readonly ContributorApplication[];
  profiles: readonly ContributorProfile[];
  invitations: readonly ContributorInvitation[];
}>;
export type ContributorResult =
  { ok: true; snapshot: ContributorSnapshot; message: string } | { ok: false; error: string };
export interface ContributorRepository {
  initial(): ContributorSnapshot;
  applicant(snapshot: ContributorSnapshot, scope: ContributorScope | null): ApplicantView | null;
  profile(snapshot: ContributorSnapshot, scope: ContributorScope | null): ContributorProfile | null;
  queue(
    snapshot: ContributorSnapshot,
    scope: ContributorScope | null,
  ): readonly ContributorApplication[];
  invitations(
    snapshot: ContributorSnapshot,
    scope: ContributorScope | null,
  ): readonly ContributorInvitation[];
  execute(
    snapshot: ContributorSnapshot,
    scope: ContributorScope | null,
    displayName: string,
    command: ContributorCommand,
  ): ContributorResult;
}
