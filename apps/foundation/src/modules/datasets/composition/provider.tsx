'use client';
import type { ReactNode } from 'react';
import { usePreview, resolveScope, canManage } from '@neumae/account/tenancy';
import { useContributor, useResearch } from '@/modules/labs/client';
import { DatasetSession } from '../features/context';
import { mockDatasetRepository } from '../infrastructure/adapters/mock-dataset-repository';
import type { DatasetProjectAccess } from '../domain/dataset';
export function DatasetPreviewProvider({ children }: { children: ReactNode }) {
  const { state } = usePreview(),
    { profile, displayName } = useContributor(),
    research = useResearch();
  const resolved = resolveScope(state, state.active);
  const owner = resolved
    ? {
        tenantId: resolved.tenant.id,
        workspaceId: resolved.workspace.id,
        label: resolved.tenant.name,
        kind: resolved.tenant.kind,
      }
    : null;
  function get(id: string): DatasetProjectAccess | null {
    const detail = research.detail(id);
    if (!detail) return null;
    const { project, scope, role } = detail;
    return {
      scope,
      owner: project.owner,
      name: project.name,
      visibility: project.visibility,
      active: project.status === 'active',
      reviewerIds: project.members.filter((m) => m.role === 'reviewer').map((m) => m.identityId),
      experimentIds: project.experiments.map((e) => e.id),
      writableExperimentIds:
        project.status === 'active' &&
        ['lead', 'researcher', 'engineer', 'data-contributor'].includes(role)
          ? project.experiments
              .filter((e) => e.stage === 'Draft' && e.author === state.identityId)
              .map((e) => e.id)
          : [],
    };
  }
  const projects = {
    get,
    projects: () =>
      research.mine.flatMap((s) => {
        const access = get(s.id);
        return access ? [access] : [];
      }),
  };
  const canCreate =
    !!resolved &&
    canManage(resolved.membership.role) &&
    ['personal', 'labs', 'enterprise'].includes(resolved.workspace.product);
  return (
    <DatasetSession
      repo={mockDatasetRepository}
      actor={{
        identityId: state.identityId,
        name: displayName,
        profile,
        active: resolved ? state.active : null,
        owner,
        canCreate,
      }}
      projects={projects}
    >
      {children}
    </DatasetSession>
  );
}
