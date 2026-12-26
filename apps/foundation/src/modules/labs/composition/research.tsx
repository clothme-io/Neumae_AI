'use client';
import type { ReactNode } from 'react';
import { usePreview, resolveScope, canManage } from '@neumae/account/tenancy';
import { useContributor } from '../features/contributor-programme/context';
import { ResearchSession } from '../features/research/context';
import { mockResearchRepository } from '../infrastructure/adapters/mock-research-repository';
export function ResearchPreviewProvider({ children }: { children: ReactNode }) {
  const { state } = usePreview();
  const { profile, displayName } = useContributor();
  const resolved = resolveScope(state, state.active);
  const owner = resolved
    ? {
        tenantId: resolved.tenant.id,
        workspaceId: resolved.workspace.id,
        label: resolved.tenant.name,
        kind: resolved.tenant.kind,
      }
    : null;
  const canCreate =
    !!resolved &&
    canManage(resolved.membership.role) &&
    ['personal', 'labs', 'enterprise'].includes(resolved.workspace.product);
  return (
    <ResearchSession
      repository={mockResearchRepository}
      actor={{
        identityId: state.identityId,
        name: displayName,
        profile,
        active: resolved ? state.active : null,
        owner,
        canCreate,
      }}
    >
      {children}
    </ResearchSession>
  );
}
