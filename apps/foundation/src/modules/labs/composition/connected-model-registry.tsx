'use client';
import { modelRegistryRepository } from '../infrastructure/adapters/connected-model-registry';
import {
  ConnectedModelManagementView,
  ConnectedPublicModelsView,
} from '../features/model-registry/connected';
export function ConnectedModelManagement() {
  return <ConnectedModelManagementView repo={modelRegistryRepository} />;
}
export function ConnectedPublicModels({ summary = false }: { summary?: boolean }) {
  return <ConnectedPublicModelsView repo={modelRegistryRepository} summary={summary} />;
}
