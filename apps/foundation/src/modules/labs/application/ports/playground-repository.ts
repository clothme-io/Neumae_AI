import type { PlaygroundEvent, PlaygroundRequest } from '@neumae/contracts';
/** Presentation-local mock stream port. Production transport and authenticated scope are pending. */
export interface PlaygroundRepository {
  stream(request: PlaygroundRequest, signal: AbortSignal): AsyncIterable<PlaygroundEvent>;
}
