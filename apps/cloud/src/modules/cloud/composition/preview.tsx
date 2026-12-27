'use client';
import type { ReactNode } from 'react';
import { CloudProjectProvider } from '../features/project-preview';
import { previewCloudRepository } from '../infrastructure/preview-cloud-repository';

// Only mounted by WorkspaceEntry in preview mode. ConnectedWorkspace never receives this adapter.
export function CloudProjectPreview({ children }: { children: ReactNode }) {
  return (
    <CloudProjectProvider repository={previewCloudRepository}>{children}</CloudProjectProvider>
  );
}
