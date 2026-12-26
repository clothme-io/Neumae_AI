'use client';
import type { ReactNode } from 'react';
import { usePreview } from '@neumae/account/tenancy';
import { ContributorSession } from '../features/contributor-programme/context';
import { mockContributorRepository } from '../infrastructure/adapters/mock-contributor-repository';
import { ResearchPreviewProvider } from './research';
import { programmeId } from '../domain/contributors';
export function ContributorPreviewProvider({ children }: { children: ReactNode }) {
  const { state, sessionRevision } = usePreview();
  const person = state.identities.find((i) => i.id === state.identityId);
  const scope = person ? { identityId: person.id, programmeId } : null;
  return (
    <ContributorSession
      key={sessionRevision + ':' + (person?.id ?? 'guest')}
      repository={mockContributorRepository}
      scope={scope}
      displayName={person?.displayName ?? 'Guest preview'}
    >
      <ResearchPreviewProvider>{children}</ResearchPreviewProvider>
    </ContributorSession>
  );
}
