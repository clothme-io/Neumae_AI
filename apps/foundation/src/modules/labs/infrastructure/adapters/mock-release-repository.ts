import type { ModelReleaseDto, EvaluationEvidence } from '@neumae/contracts';
import type { ReleaseRepository } from '../../application/ports/release-repository';
type ModelId = 'text-reference' | 'code-reference' | 'vision-reference';
const details: Record<
  ModelId,
  { modality: string; uses: string[]; limitations: string[]; evaluations: EvaluationEvidence[] }
> = {
  'text-reference': {
    modality: 'Text → text',
    uses: [
      'Research on instruction following',
      'Language evaluation and documentation',
      'Experimenting with evaluation protocols',
    ],
    limitations: [
      'No trained model or checkpoint exists for this example.',
      'Accuracy, languages, context length and deployment suitability have not been established.',
    ],
    evaluations: [
      {
        id: 'instructions',
        name: 'Instruction following',
        area: 'Language',
        methodology: 'Versioned held-out instruction set; human rubric and reproducible scoring.',
        measuredResult: null,
        status: 'Not measured',
        illustrativeScore: 72,
      },
      {
        id: 'grounding',
        name: 'Factual grounding',
        area: 'Reliability',
        methodology: 'Evidence-supported answer set with independent adjudication.',
        measuredResult: null,
        status: 'Not measured',
        illustrativeScore: 61,
      },
      {
        id: 'safety',
        name: 'Responsible AI review',
        area: 'Safety',
        methodology: 'Risk-based adversarial evaluation by independent reviewers.',
        measuredResult: null,
        status: 'Pending independent review',
      },
    ],
  },
  'code-reference': {
    modality: 'Text and code → text and code',
    uses: [
      'Research on code understanding',
      'Evaluation of repository tasks',
      'Reproducible benchmark development',
    ],
    limitations: [
      'No trained code model or runtime is supplied.',
      'Generated code must be independently reviewed and tested before use.',
    ],
    evaluations: [
      {
        id: 'correctness',
        name: 'Functional correctness',
        area: 'Code',
        methodology: 'Held-out programming tasks with independently reviewed test cases.',
        measuredResult: null,
        status: 'Not measured',
        illustrativeScore: 68,
      },
      {
        id: 'repo',
        name: 'Repository understanding',
        area: 'Code',
        methodology: 'Versioned repositories and task-specific grading criteria.',
        measuredResult: null,
        status: 'Not measured',
        illustrativeScore: 54,
      },
      {
        id: 'safety',
        name: 'Secure coding review',
        area: 'Safety',
        methodology: 'Independent security evaluation and risk assessment.',
        measuredResult: null,
        status: 'Pending independent review',
      },
    ],
  },
  'vision-reference': {
    modality: 'Image and text → text (planned)',
    uses: [
      'Research on visual understanding',
      'Documenting image/text benchmarks',
      'Multimodal evaluation protocols',
    ],
    limitations: [
      'No image processing model or upload service is connected.',
      'Modality support, image limits and accuracy have not been established.',
    ],
    evaluations: [
      {
        id: 'vision',
        name: 'Visual understanding',
        area: 'Multimodal',
        methodology: 'Licensed, held-out image tasks with human review.',
        measuredResult: null,
        status: 'Not measured',
        illustrativeScore: 63,
      },
      {
        id: 'grounding',
        name: 'Visual grounding',
        area: 'Reliability',
        methodology: 'Versioned examples with verified image annotations.',
        measuredResult: null,
        status: 'Not measured',
        illustrativeScore: 58,
      },
      {
        id: 'safety',
        name: 'Multimodal safety review',
        area: 'Safety',
        methodology: 'Independent testing for modality-specific risks.',
        measuredResult: null,
        status: 'Pending independent review',
      },
    ],
  },
};
function fixture(id: ModelId, version: string, archived = false): ModelReleaseDto {
  const entry = details[id];
  return {
    modelId: id,
    version,
    date: archived ? '2026-12-20' : '2026-12-24',
    stage: archived ? 'Archive' : id === 'code-reference' ? 'Candidate' : 'Research',
    summary: archived
      ? 'Earlier fictional documentation snapshot kept to demonstrate version history.'
      : 'Illustrative model documentation prepared for release-review workflows. No model has been trained or released by this record.',
    changes: archived
      ? ['Draft model record created for the UI preview.']
      : [
          'Expanded model card and intended-use documentation.',
          'Added evaluation evidence and release-readiness sections.',
          'Added version-specific playground eligibility.',
        ],
    intendedUses: entry.uses,
    limitations: entry.limitations,
    architecture: {
      family: 'Not established',
      parameters: 'Not specified',
      contextLength: 'Not measured',
      modalities: entry.modality,
      trainingData: 'No dataset or training run attached',
    },
    license: {
      status: 'Pending',
      name: null,
      weightsAvailable: false,
      commercialUse: 'Not determined',
    },
    evaluations: archived ? [] : entry.evaluations,
    gates: [
      {
        id: 'card',
        label: 'Verified model card and provenance',
        status: 'pending',
        detail: 'Record training data provenance, architecture, artifacts and limitations.',
      },
      {
        id: 'eval',
        label: 'Independent evaluation',
        status: 'not-started',
        detail: 'Publish reproducible measurements and independent review.',
      },
      {
        id: 'legal',
        label: 'Licensing and data rights',
        status: 'pending',
        detail: 'Confirm model artifact rights, license and distribution terms.',
      },
      {
        id: 'safety',
        label: 'Trust and safety assessment',
        status: 'not-started',
        detail: 'Complete security, risk and responsible AI review.',
      },
      {
        id: 'approval',
        label: 'Formal release authorization',
        status: 'not-started',
        detail: 'Obtain the required release approval before public deployment.',
      },
    ],
    availability: 'Not released',
    synthetic: true,
    playground: archived || id === 'vision-reference' ? 'unavailable' : 'scripted-text',
  };
}
const records = [
  fixture('text-reference', '0.1'),
  fixture('text-reference', '0.0.1', true),
  fixture('code-reference', '0.1'),
  fixture('code-reference', '0.0.1', true),
  fixture('vision-reference', '0.1'),
];
export const mockReleaseRepository: ReleaseRepository = {
  async listForModel(modelId) {
    return records.filter((r) => r.modelId === modelId);
  },
};
