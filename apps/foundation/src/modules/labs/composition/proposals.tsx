'use client';
import type { ReactNode } from 'react';
import { canManage, resolveScope, usePreview } from '@neumae/account/tenancy';
import { useDatasets } from '@/modules/datasets/client';
import { useResearch } from '../features/research/context';
import { ProposalSession } from '../features/proposals/context';
import { mockProposalRepository } from '../infrastructure/adapters/mock-proposal-repository';
import type { ProposalEvidenceView } from '../domain/proposals';

export function ProposalPreviewProvider({ children }: { children: ReactNode }) {
  const research = useResearch(),
    data = useDatasets();
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  const projects = research.mine.flatMap((p) => {
    const detail = research.detail(p.id);
    return detail ? [{ project: detail.project, role: detail.role }] : [];
  });
  function evidence(projectId: string): ProposalEvidenceView[] {
    const project = projects.find((p) => p.project.id === projectId)?.project;
    const experiments: ProposalEvidenceView[] =
      project?.experiments.map((e) => {
        const pin = data.links(project.id, e.id).at(-1);
        const ready =
          ['Validated', 'Negative results'].includes(e.stage) &&
          !!e.results &&
          (!pin || pin.usable);
        return {
          reference: { kind: 'experiment', experimentId: e.id },
          label: e.title,
          description:
            e.baseline.label +
            ' · v' +
            e.baseline.version +
            ' · ' +
            e.stage +
            (pin
              ? ' · ' +
                pin.reference.datasetName +
                ' v' +
                pin.reference.versionNumber +
                (pin.usable ? '' : ' (blocked)')
              : ' · metadata only'),
          eligible: ready,
          contributors: e.contributors,
          href: '/labs/research/' + project.id + '/experiments/' + e.id,
        };
      }) ?? [];
    // Only metadata from public, accessible versions is offered directly. Private data remains behind a project experiment reference.
    const datasets: ProposalEvidenceView[] = data.directory
      .filter((d) => d.visibility === 'public')
      .flatMap((d) => {
        const detail = data.detail(d.id);
        return (
          detail?.versions.map((v) => ({
            reference: { kind: 'dataset' as const, datasetId: d.id, versionId: v.id },
            label: d.name + ' · v' + v.number,
            description:
              v.status +
              ' · ' +
              v.recordCount +
              ' fictional records · ' +
              v.permittedUses.join(', '),
            eligible:
              v.status === 'Published' &&
              detail.summary.status !== 'Archived' &&
              v.permittedUses.length > 0,
            contributors: [
              ...new Set(data.detail(d.id, v.id)?.records.map((r) => r.contributorId) ?? []),
            ],
            href: '/labs/datasets/' + d.id + '/versions',
          })) ?? []
        );
      });
    return [
      {
        reference: { kind: 'concept' },
        label: 'Concept / written rationale',
        description: 'No experiment or dataset linked.',
        eligible: false,
        contributors: [],
      },
      ...experiments,
      ...datasets,
    ];
  }
  return (
    <ProposalSession
      repo={mockProposalRepository}
      env={{
        actor: research.actor,
        projects,
        evidence,
        previewReviewers: [
          { id: 'casey', name: 'Casey Chen' },
          { id: 'riley', name: 'Riley Park' },
        ],
        canCreateStandalone:
          !!selected && canManage(selected.membership.role) && selected.tenant.kind === 'personal',
      }}
    >
      {children}
    </ProposalSession>
  );
}
