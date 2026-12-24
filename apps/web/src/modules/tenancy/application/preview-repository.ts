import type { PreviewCommand, PreviewResult, PreviewState } from '@neumae/contracts';
export interface PreviewRepository {
  initial(): PreviewState;
  apply(state: PreviewState, command: PreviewCommand): PreviewResult;
}
export function executePreview(
  repository: PreviewRepository,
  state: PreviewState,
  command: PreviewCommand,
): PreviewResult {
  return repository.apply(state, command);
}
