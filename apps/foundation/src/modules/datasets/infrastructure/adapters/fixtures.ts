import type {
  Dataset,
  DatasetContribution,
  DatasetExample,
  DatasetGrant,
  DatasetVersion,
  ResearchOwner,
  DatasetReference,
} from '@neumae/contracts';
import type { DatasetCandidate } from '../../domain/dataset';
export const candidates: readonly DatasetCandidate[] = [
  { id: 'casey', name: 'Casey Chen' },
  { id: 'riley', name: 'Riley Park' },
  { id: 'jordan', name: 'Jordan Lee' },
];
const owner: ResearchOwner = {
  tenantId: 'research',
  workspaceId: 'research-labs',
  label: 'Research Collective',
  kind: 'community',
};
const personal = (id: string, name: string): ResearchOwner => ({
  tenantId: 'personal-' + id,
  workspaceId: id + '-personal',
  label: name + ' personal workspace',
  kind: 'personal',
});
const review = (identityId: string, name: string): DatasetGrant => ({
  identityId,
  name,
  role: 'reviewer',
});
const example = (input: string, output: string): DatasetExample => ({
  input,
  output,
  explanation: 'Fictional demonstration for the preview.',
  source: 'Synthetic example created for UI-08.',
  rights: 'original',
  permittedUses: ['evaluation'],
});
function seedVersion(id: string): DatasetVersion {
  const records = [
    {
      ...example('What is 2 + 3?', '5'),
      id: id + '-r1',
      contributorId: 'jordan',
      contributorName: 'Jordan Lee',
      contributionId: id + '-c1',
    },
    {
      ...example('What is 4 × 3?', '12'),
      id: id + '-r2',
      contributorId: 'casey',
      contributorName: 'Casey Chen',
      contributionId: id + '-c2',
    },
  ];
  return {
    id: id + '-v1',
    number: 1,
    previousId: '',
    summary: 'Initial fictional evaluated examples.',
    records,
    contributionIds: records.map((r) => r.contributionId),
    permittedUses: ['evaluation'],
    status: 'Published',
    withdrawalReason: '',
  };
}
export function fixtures(): { datasets: Dataset[]; links: DatasetReference[] } {
  const base: Dataset = {
    id: 'math-reasoning',
    name: 'Mathematical reasoning',
    description: 'Fictional arithmetic examples for evaluating elementary reasoning.',
    category: 'Mathematics',
    language: 'English',
    kind: 'Question and answer',
    visibility: 'public',
    projectId: '',
    permittedUses: ['evaluation', 'training'],
    open: true,
    owner,
    ownerId: 'casey',
    grants: [review('riley', 'Riley Park')],
    versions: [seedVersion('math-reasoning')],
    contributions: [],
    archived: false,
  };
  const pending: DatasetContribution = {
    id: 'math-pending',
    datasetId: base.id,
    authorId: 'jordan',
    authorName: 'Jordan Lee',
    operation: 'add',
    targetId: '',
    baseVersionId: 'math-reasoning-v1',
    example: example('What is 9 minus 4?', '5'),
    reviewerId: 'riley',
    status: 'Independent review',
    includedIn: '',
    history: [
      {
        actorId: 'jordan',
        actorName: 'Jordan Lee',
        status: 'Submitted',
        note: 'Fictional example submitted.',
      },
      {
        actorId: 'jordan',
        actorName: 'Jordan Lee',
        status: 'Independent review',
        note: 'Structure checked; assigned reviewer required.',
      },
    ],
  };
  const approved: DatasetContribution = {
    ...pending,
    id: 'math-approved',
    example: example('What is 8 divided by 2?', '4'),
    status: 'Approved',
    history: [
      ...pending.history,
      {
        actorId: 'riley',
        actorName: 'Riley Park',
        status: 'Approved',
        note: 'Illustrative quality and provenance review complete.',
      },
    ],
  };
  base.contributions = [
    ...base.versions[0].records.map((r) => ({
      ...pending,
      id: r.contributionId,
      authorId: r.contributorId,
      authorName: r.contributorName,
      example: {
        input: r.input,
        output: r.output,
        explanation: r.explanation,
        source: r.source,
        rights: r.rights,
        permittedUses: r.permittedUses,
      },
      status: 'Approved' as const,
      baseVersionId: '',
      includedIn: base.versions[0].id,
      history: [
        {
          actorId: r.contributorId,
          actorName: r.contributorName,
          status: 'Submitted' as const,
          note: 'Fictional initial snapshot submission.',
        },
        {
          actorId: 'riley',
          actorName: 'Riley Park',
          status: 'Approved' as const,
          note: 'Fictional independent review.',
        },
      ],
    })),
    pending,
    approved,
  ];
  const newBase = { ...base, versions: [], contributions: [], grants: [] };
  return {
    datasets: [
      base,
      {
        ...newBase,
        id: 'multilingual-instruction',
        name: 'Multilingual instruction',
        description: 'Synthetic translation and instruction examples.',
        category: 'Languages',
        language: 'Multilingual',
        kind: 'Translation',
        visibility: 'community',
        owner: personal('riley', 'Riley’s'),
        ownerId: 'riley',
        grants: [review('casey', 'Casey Chen')],
        versions: [
          {
            ...seedVersion('multilingual-instruction'),
            records: [
              {
                ...example('Hello', 'Bonjour'),
                id: 'lang-r1',
                contributorId: 'riley',
                contributorName: 'Riley Park',
                contributionId: 'lang-c1',
              },
            ],
            contributionIds: ['lang-c1'],
          },
        ],
      },
      {
        ...newBase,
        id: 'efficient-evaluation',
        name: 'Efficient inference evaluation',
        description: 'Project-restricted fictional paired evaluation inputs.',
        category: 'Engineering',
        visibility: 'project',
        projectId: 'efficient-inference',
        owner,
        ownerId: 'casey',
        grants: [review('riley', 'Riley Park')],
        versions: [seedVersion('efficient-evaluation')],
      },
      {
        ...newBase,
        id: 'science-explanations',
        name: 'Scientific explanations',
        description: 'Create original fictional learning examples for qualitative evaluation.',
        category: 'Science',
        visibility: 'community',
        owner: personal('jordan', 'Jordan’s'),
        ownerId: 'jordan',
        grants: [review('casey', 'Casey Chen')],
      },
      {
        ...newBase,
        id: 'atlas-private-data',
        name: 'Atlas internal reference',
        description: 'Private fictional institutional evaluation examples.',
        category: 'Engineering',
        visibility: 'institutional-private',
        owner: {
          tenantId: 'institute',
          workspaceId: 'atlas-enterprise',
          label: 'Atlas Institute',
          kind: 'institution',
        },
        ownerId: 'casey',
        open: false,
        versions: [seedVersion('atlas-private-data')],
      },
    ],
    links: [
      {
        datasetId: base.id,
        versionId: 'math-reasoning-v1',
        versionNumber: 1,
        datasetName: base.name,
        purpose: 'evaluation',
        projectId: 'efficient-inference',
        experimentId: 'baseline-comparison',
        ownerTenantId: 'research',
        ownerWorkspaceId: 'research-labs',
      },
    ],
  };
}
