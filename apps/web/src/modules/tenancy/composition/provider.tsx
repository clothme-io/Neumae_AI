'use client';
import type { ReactNode } from 'react';
import { PreviewProvider } from '../features/preview-context';
import { mockPreviewRepository } from '../infrastructure/mock-preview-repository';
export function WorkspacePreviewProvider({ children }: { children: ReactNode }) {
  return <PreviewProvider repository={mockPreviewRepository}>{children}</PreviewProvider>;
}
