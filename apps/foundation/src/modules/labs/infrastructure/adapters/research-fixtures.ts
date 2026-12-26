import type {
  Baseline,
  ResearchProject,
  ResearchMember,
  ResearchOwner,
  Experiment,
} from '@neumae/contracts';
import type { ResearchCandidate } from '../../application/ports/research-repository';
import { examples } from './mock-model-repository';
export const baselineModels: readonly Baseline[] = examples.map((m) => ({
  id: m.id,
  version: m.version,
  label: m.displayName,
  capability: m.capability,
}));
export const candidates: readonly ResearchCandidate[] = [
  { identityId: 'casey', name: 'Casey Chen', disciplines: ['engineer'] },
  { identityId: 'riley', name: 'Riley Park', disciplines: ['researcher'] },
  { identityId: 'jordan', name: 'Jordan Lee', disciplines: ['data-contributor'] },
];
const lead: ResearchMember = { identityId: 'casey', name: 'Casey Chen', role: 'lead' };
const reviewer: ResearchMember = { identityId: 'riley', name: 'Riley Park', role: 'reviewer' };
const data: ResearchMember = { identityId: 'jordan', name: 'Jordan Lee', role: 'data-contributor' };
const owner: ResearchOwner = {
  tenantId: 'research',
  workspaceId: 'research-labs',
  label: 'Research Collective',
  kind: 'community',
};
export function blankExperiment(
  id: string,
  title: string,
  hypothesis: string,
  baseline: Baseline,
  author: string,
): Experiment {
  return {
    id,
    title,
    hypothesis,
    baseline,
    author,
    contributors: [author],
    methodology: '',
    dataset: '',
    metric: '',
    criterion: '',
    reviewer: '',
    baselineValue: '',
    candidateValue: '',
    results: '',
    limitations: '',
    reproduction: '',
    stage: 'Draft',
    history: [],
  };
}
export function initialResearch(): ResearchProject[] {
  const sample: ResearchProject = {
    id: 'efficient-inference',
    name: 'Efficient inference',
    description:
      'Explore lightweight evaluation strategies for reducing inference overhead while preserving answer quality.',
    category: 'Efficiency',
    visibility: 'public',
    baseline: baselineModels[0],
    disciplines: ['engineer', 'researcher', 'data-contributor'],
    status: 'active',
    owner,
    objectives: 'Compare evaluation methods and document reproducible efficiency evidence.',
    hypothesis: 'A smaller evaluation batch can preserve comparative signal.',
    evaluation:
      'Record synthetic accuracy, latency, limitations and repeatability before any independent decision.',
    members: [lead, reviewer, data],
    requests: [],
    tasks: [
      {
        id: 'task-fixture',
        title: 'Review sample evaluation labels',
        description: 'Inspect the fictional labels for consistency.',
        assignee: 'jordan',
        priority: 'Normal',
        status: 'In progress',
        experimentId: 'baseline-comparison',
      },
    ],
    discussions: [
      {
        id: 'discussion-fixture',
        title: 'Evaluation protocol',
        body: 'Which samples should be reviewed before comparing results? Use fictional examples only.',
        author: 'casey',
        replies: [
          { author: 'jordan', body: 'I can review language coverage and label consistency.' },
        ],
      },
    ],
    documents: [
      {
        id: 'doc-fixture',
        title: 'Research notes',
        revisions: [
          {
            revision: 1,
            author: 'casey',
            body: 'Synthetic protocol: record model version and evaluation criteria.',
          },
          {
            revision: 2,
            author: 'jordan',
            body: 'Synthetic protocol: record model version, evaluation criteria and language coverage.',
          },
        ],
      },
    ],
    experiments: [
      {
        ...blankExperiment(
          'baseline-comparison',
          'Baseline comparison',
          'A modest batch may preserve quality.',
          baselineModels[0],
          'casey',
        ),
        methodology: 'Compare fictional paired evaluation summaries.',
        dataset: 'Example evaluation set · v0.1 (metadata only)',
        metric: 'Accuracy (%)',
        criterion: 'Candidate at least baseline accuracy',
        reviewer: 'riley',
        baselineValue: '82',
        candidateValue: '84',
        results: 'Illustrative comparison: +2 percentage points.',
        limitations: 'Fabricated metrics; no model was run.',
        reproduction: 'Compare the supplied synthetic numbers.',
        stage: 'Independent validation',
        history: [
          {
            actor: 'casey',
            stage: 'Independent validation',
            note: 'Fictional evidence submitted for independent review.',
          },
        ],
      },
      {
        ...blankExperiment(
          'paired-coverage',
          'Paired evaluation coverage',
          'A versioned paired protocol can improve evaluation coverage.',
          baselineModels[0],
          'casey',
        ),
        methodology: 'Fictional paired coverage comparison using the same example questions.',
        dataset: 'Synthetic coverage set v1 (metadata only)',
        metric: 'Coverage (%)',
        criterion: 'No loss of coverage',
        reviewer: 'riley',
        baselineValue: '80',
        candidateValue: '83',
        results: 'Invented coverage improvement of 3 percentage points.',
        limitations: 'No model was run; example evidence only.',
        reproduction: 'Compare the supplied fictional coverage scores.',
        stage: 'Validated',
        history: [
          {
            actor: 'casey',
            stage: 'Independent validation',
            note: 'Submitted synthetic coverage evidence.',
          },
          {
            actor: 'riley',
            stage: 'Validated',
            note: 'Validated the fictional comparison scenario.',
          },
        ],
      },
      {
        ...blankExperiment(
          'format-coverage',
          'Response format evaluation',
          'A paired output format protocol can improve fictional consistency.',
          baselineModels[0],
          'casey',
        ),
        contributors: ['casey', 'jordan'],
        methodology: 'Compare versioned fictional format cases.',
        dataset: 'Synthetic format cases v1 (metadata only)',
        metric: 'Format consistency (%)',
        criterion: 'No reduction in consistency',
        reviewer: 'riley',
        baselineValue: '88',
        candidateValue: '91',
        results: 'Invented consistency improvement of 3 percentage points.',
        limitations: 'No real model was evaluated.',
        reproduction: 'Compare the supplied example scores.',
        stage: 'Validated',
        history: [
          {
            actor: 'casey',
            stage: 'Independent validation',
            note: 'Submitted fictional format evaluation.',
          },
          {
            actor: 'riley',
            stage: 'Validated',
            note: 'Validated the synthetic comparison scenario.',
          },
        ],
      },
      {
        ...blankExperiment(
          'browser-evaluation',
          'Browser evaluation walkthrough',
          'Explore how a reproducible evaluation might compare a baseline and candidate.',
          baselineModels[0],
          'casey',
        ),
        methodology: 'Replay a fixed synthetic inspection and evaluation fixture in the browser.',
        dataset: 'Synthetic walkthrough fixture · v1 (metadata only)',
        metric: 'Accuracy (%)',
        criterion: 'Document limitations and compare example scores; real validation pending.',
        reviewer: 'riley',
        stage: 'Exploration authorized',
        history: [
          {
            actor: 'casey',
            stage: 'Review requested',
            note: 'Requested a fictional walkthrough review.',
          },
          {
            actor: 'riley',
            stage: 'Exploration authorized',
            note: 'Approved the local synthetic walkthrough only.',
          },
        ],
      },
    ],
    activity: [
      { actor: 'casey', message: 'Recorded a fictional baseline comparison.' },
      { actor: 'jordan', message: 'Revised research notes.' },
    ],
  };
  const base = {
    ...sample,
    tasks: [],
    discussions: [],
    documents: [],
    experiments: [],
    activity: [],
    requests: [],
  };
  return [
    sample,
    {
      ...base,
      id: 'multilingual-intelligence',
      name: 'Multilingual intelligence',
      description: 'Collaborate on language coverage and multilingual evaluation methodology.',
      category: 'Data & languages',
      visibility: 'community',
      owner: {
        tenantId: 'personal-riley',
        workspaceId: 'riley-personal',
        label: 'Riley’s personal workspace',
        kind: 'personal',
      },
      members: [{ ...reviewer, role: 'lead' }, data],
      disciplines: ['researcher', 'data-contributor'],
    },
    {
      ...base,
      id: 'code-quality',
      name: 'Code quality evaluation',
      description: 'Establish an evaluation plan for reproducible code understanding research.',
      category: 'Evaluation',
      baseline: baselineModels[1],
      members: [lead],
      disciplines: ['engineer', 'researcher'],
      requests: [
        {
          identityId: 'riley',
          name: 'Riley Park',
          role: 'reviewer',
          kind: 'invitation',
          status: 'pending',
        },
        {
          identityId: 'jordan',
          name: 'Jordan Lee',
          role: 'data-contributor',
          kind: 'request',
          status: 'pending',
        },
      ],
    },
    {
      ...base,
      id: 'alignment-evaluation',
      name: 'Alignment evaluation',
      description: 'Explore fictional rubrics for consistent evaluation of model behavior.',
      category: 'Safety',
      owner: {
        tenantId: 'personal-riley',
        workspaceId: 'riley-personal',
        label: 'Riley’s personal workspace',
        kind: 'personal',
      },
      members: [{ ...reviewer, role: 'lead' }],
      disciplines: ['researcher', 'data-contributor', 'engineer'],
    },
    {
      ...base,
      id: 'atlas-private',
      name: 'Atlas internal research',
      description: 'Private fictional institutional evaluation.',
      visibility: 'private',
      owner: {
        tenantId: 'institute',
        workspaceId: 'atlas-enterprise',
        label: 'Atlas Institute',
        kind: 'institution',
      },
      members: [lead],
      objectives: 'Institution-scoped fictional evaluation notes.',
    },
  ];
}
