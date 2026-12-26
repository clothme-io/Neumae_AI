'use client';
import type { ReactNode } from 'react';
import { useDatasets } from '@/modules/datasets/client';
import { useProposals } from '../features/proposals/context';
import { CandidateSession } from '../features/release-candidates/context';
import { toReleaseSource } from '../domain/release-candidates';
import { evidenceReady, evidenceFor, projectFor } from '../domain/proposals';
import { mockCandidateRepository } from '../infrastructure/adapters/mock-candidate-repository';
export function ReleaseCandidatePreviewProvider({ children }: { children: ReactNode }) {
  const proposals = useProposals();
  const datasets = useDatasets();
  const sources = proposals.records.flatMap((p) => {
    const detail = projectFor(proposals.env, p.projectId);
    const source =
      detail &&
      toReleaseSource(
        p,
        detail.project,
        evidenceReady(p, evidenceFor(proposals.env, p.projectId, p.draft.evidence)),
      );
    if (!source) return [];
    // Do not transfer any confidential/institutional dataset metadata into a shared release dossier.
    const pin = datasets.links(source.projectId, source.experimentId).at(-1);
    if (!pin) return [source];
    const publicDataset = datasets.directory.find(
      (d) => d.id === pin.reference.datasetId && d.visibility === 'public',
    );
    if (!pin.usable || !publicDataset) return [];
    return [
      {
        ...source,
        datasetVersion: {
          datasetId: pin.reference.datasetId,
          versionId: pin.reference.versionId,
          label: pin.reference.datasetName + ' v' + pin.reference.versionNumber,
        },
      },
    ];
  });
  return (
    <CandidateSession repo={mockCandidateRepository} env={{ actor: proposals.env.actor, sources }}>
      {children}
    </CandidateSession>
  );
}
