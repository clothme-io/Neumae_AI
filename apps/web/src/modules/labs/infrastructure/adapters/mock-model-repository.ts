import type { Model } from '../../domain/model';
import type { ModelRepository } from '../../application/ports/model-repository';
export const examples = [
  {
    id: 'text-reference',
    displayName: 'Text reference',
    family: 'Research example',
    version: '0.1',
    description:
      'Illustrative general-purpose language model record for reviewing model documentation and evaluation workflows.',
    capability: 'Text',
    stage: 'Research',
    parametersLabel: 'Not specified',
    updatedOn: '2026-12-24',
    synthetic: true,
  },
  {
    id: 'code-reference',
    displayName: 'Code reference',
    family: 'Research example',
    version: '0.1',
    description:
      'Example registry record for code understanding, repository tasks and reproducible benchmark submission.',
    capability: 'Code',
    stage: 'Candidate',
    parametersLabel: 'Not specified',
    updatedOn: '2026-12-24',
    synthetic: true,
  },
  {
    id: 'vision-reference',
    displayName: 'Vision reference',
    family: 'Research example',
    version: '0.1',
    description:
      'Illustrative multimodal research entry for documenting vision and text evaluation protocols.',
    capability: 'Multimodal',
    stage: 'Research',
    parametersLabel: 'Not specified',
    updatedOn: '2026-12-24',
    synthetic: true,
  },
] as const satisfies readonly Model[];
export const mockModelRepository: ModelRepository = {
  async list() {
    return examples;
  },
  async find(id) {
    return examples.find((example) => example.id === id) ?? null;
  },
};
