'use client';
import type { ReactNode } from 'react';
import { PreviewProvider } from '../features/preview-context';
import { surfacePreviewRepository } from '../infrastructure/mock-preview-repository';
import type { Surface } from '../../../surface';
export function WorkspacePreviewProvider({
  children,
  surface,
}: {
  children: ReactNode;
  surface: Surface;
}) {
  return (
    <PreviewProvider surface={surface} repository={surfacePreviewRepository(surface)}>
      {children}
    </PreviewProvider>
  );
}
