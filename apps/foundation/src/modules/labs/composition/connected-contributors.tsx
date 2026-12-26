'use client';
import { ConnectedContributorProgrammeView } from '../features/contributor-programme/connected';
import { connectedContributorRepository } from '../infrastructure/adapters/connected-contributor-repository';
export function ConnectedContributorProgramme() {
  return <ConnectedContributorProgrammeView repo={connectedContributorRepository} />;
}
