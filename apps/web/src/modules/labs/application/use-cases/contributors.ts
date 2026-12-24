import type { ContributorCommand, ContributorScope } from '@neumae/contracts';
import type { ContributorRepository, ContributorSnapshot } from '../ports/contributor-repository';
export function contributorUseCases(
  repository: ContributorRepository,
  snapshot: ContributorSnapshot,
  scope: ContributorScope | null,
  displayName: string,
) {
  return {
    applicant: repository.applicant(snapshot, scope),
    profile: repository.profile(snapshot, scope),
    queue: repository.queue(snapshot, scope),
    invitations: repository.invitations(snapshot, scope),
    execute: (command: ContributorCommand) =>
      repository.execute(snapshot, scope, displayName, command),
  };
}
