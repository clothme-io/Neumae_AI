/** UI-05 example-only contracts. No production model, run or publication is represented. */
export type ReleaseGateState = 'pending' | 'not-started';
export type EvaluationEvidence = Readonly<{
  id: string;
  name: string;
  area: string;
  methodology: string;
  measuredResult: null;
  status: 'Not measured' | 'Pending independent review';
  illustrativeScore?: number;
}>;
export type ModelReleaseDto = Readonly<{
  modelId: string;
  version: string;
  date: string;
  stage: 'Research' | 'Candidate' | 'Archive';
  summary: string;
  changes: readonly string[];
  intendedUses: readonly string[];
  limitations: readonly string[];
  architecture: Readonly<{
    family: string;
    parameters: string;
    contextLength: string;
    modalities: string;
    trainingData: string;
  }>;
  license: Readonly<{
    status: 'Pending';
    name: null;
    weightsAvailable: false;
    commercialUse: 'Not determined';
  }>;
  evaluations: readonly EvaluationEvidence[];
  gates: readonly Readonly<{
    id: string;
    label: string;
    status: ReleaseGateState;
    detail: string;
  }>[];
  availability: 'Not released';
  synthetic: true;
  playground: 'scripted-text' | 'unavailable';
}>;
export type PlaygroundScenario = 'success' | 'failure' | 'unavailable' | 'limit';
export type PlaygroundModel = Readonly<{
  modelId: string;
  version: string;
  name: string;
  capability: 'Text' | 'Code' | 'Multimodal';
  available: boolean;
}>;
export type PlaygroundRequest = Readonly<{
  modelId: string;
  version: string;
  prompt: string;
  presetId: string | null;
  temperature: number;
  maxOutputTokens: number;
  scenario: PlaygroundScenario;
}>;
export type PlaygroundFailureCode = 'INVALID_INPUT' | 'UNAVAILABLE' | 'DEMO_LIMIT' | 'DEMO_FAILURE';
export type PlaygroundEvent =
  | { type: 'delta'; text: string }
  | { type: 'completed' }
  | { type: 'failed'; code: PlaygroundFailureCode; message: string };
