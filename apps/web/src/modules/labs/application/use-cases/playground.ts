import type { PlaygroundEvent, PlaygroundModel, PlaygroundRequest } from '@neumae/contracts';
import { validateRun } from '../../domain/playground';
import type { PlaygroundRepository } from '../ports/playground-repository';
export function createPlaygroundUseCases(repository: PlaygroundRepository) {
  return {
    async *run(
      request: PlaygroundRequest,
      models: readonly PlaygroundModel[],
      signal: AbortSignal,
    ): AsyncIterable<PlaygroundEvent> {
      const error = validateRun(request, models);
      if (error) {
        yield { type: 'failed', ...error };
        return;
      }
      try {
        for await (const event of repository.stream(request, signal)) {
          if (signal.aborted) return;
          yield event;
          if (event.type === 'completed' || event.type === 'failed') return;
        }
        if (!signal.aborted)
          yield {
            type: 'failed',
            code: 'DEMO_FAILURE',
            message: 'The mock stream ended unexpectedly. Please retry.',
          };
      } catch {
        if (!signal.aborted)
          yield {
            type: 'failed',
            code: 'DEMO_FAILURE',
            message: 'The mock preview could not finish. Please retry.',
          };
      }
    },
  };
}
