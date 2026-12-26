'use client';
import type { PlaygroundModel } from '@neumae/contracts';
import { usePreview, scopeKey } from '@neumae/account/tenancy';
import { createPlaygroundUseCases } from '../application/use-cases/playground';
import { mockPlaygroundRepository } from '../infrastructure/adapters/mock-playground-repository';
import { PlaygroundView } from '../features/playground/playground-view';
const service = createPlaygroundUseCases(mockPlaygroundRepository);
export function Playground({
  models,
  initialModel,
  invalidSelection,
}: {
  models: readonly PlaygroundModel[];
  initialModel: PlaygroundModel | null;
  invalidSelection: boolean;
}) {
  const { state } = usePreview();
  const key = state.active ? scopeKey(state.active) : (state.identityId ?? 'guest');
  return (
    <PlaygroundView
      key={key + ':' + (initialModel?.modelId ?? 'none') + ':' + (initialModel?.version ?? 'none')}
      models={models}
      initialModel={initialModel}
      service={service}
      invalidSelection={invalidSelection}
    />
  );
}
