import { brand } from '@neumae/brand';
import {
  contributorDisciplines,
  type ContributorDiscipline,
  type ContributorDraft,
  type ContributorLevel,
  type ContributorStatus,
  type ContributorApplication,
  type ContributorScope,
} from '@neumae/contracts';

export const programmeId = 'founding-preview' as const;
export const tracks: Record<
  ContributorDiscipline,
  {
    label: string;
    description: string;
    focus: string;
    detailLabel: string;
    detailExample: string;
    options: readonly string[];
    opportunities: readonly { name: string; description: string }[];
  }
> = {
  researcher: {
    label: 'Researcher',
    description: 'Explore model behavior, evaluation and new research directions.',
    focus: 'Research expertise',
    detailLabel: 'Research topics and experience (optional)',
    detailExample: 'Example: Independent evaluation research and reproducible experiments',
    options: [
      'Model architecture',
      'Evaluation and alignment',
      'Training and optimization',
      'Applied AI',
      'Independent learning',
    ],
    opportunities: [
      { name: 'Model evaluation', description: 'Explore reproducible evaluation evidence.' },
      {
        name: 'Research collaboration',
        description: 'Work with other researchers on shared questions.',
      },
      { name: 'Model architecture', description: 'Investigate model design and behavior.' },
    ],
  },
  engineer: {
    label: 'Engineer',
    description: 'Build tooling, improve model efficiency and develop infrastructure.',
    focus: 'Engineering expertise',
    detailLabel: 'Programming languages and tools (optional)',
    detailExample: 'Example: Rust, Python, TypeScript and model tooling',
    options: [
      'Model engineering',
      'Distributed systems',
      'Inference optimization',
      'Developer tools',
      'Software maintenance',
    ],
    opportunities: [
      {
        name: 'Inference optimization',
        description: 'Investigate efficient serving and runtime improvements.',
      },
      { name: 'Developer tooling', description: 'Build better tools for the community.' },
      { name: 'Model engineering', description: 'Explore training and model implementation.' },
    ],
  },
  'data-contributor': {
    label: 'Data contributor',
    description:
      'Contribute knowledge, languages, datasets and human evaluation without writing code.',
    focus: 'Subject expertise',
    detailLabel: 'Languages and subject knowledge (optional)',
    detailExample: 'Example: French, science education and annotation',
    options: [
      'Languages and writing',
      'Science and mathematics',
      'Education and humanities',
      'Professional expertise',
      'Annotation and validation',
      'General knowledge',
    ],
    opportunities: [
      {
        name: 'Dataset creation',
        description: 'Contribute authorized subject knowledge and examples.',
      },
      { name: 'Data validation', description: 'Review dataset quality, rights and provenance.' },
      {
        name: 'Language contributions',
        description: 'Help improve language coverage and evaluation.',
      },
    ],
  },
};
export const levels: readonly { level: ContributorLevel; label: string; description: string }[] = [
  { level: 1, label: 'Contributor', description: 'Accepted community member' },
  {
    level: 2,
    label: 'Verified Contributor',
    description: 'Verified identity and demonstrated skills',
  },
  { level: 3, label: 'Active Contributor', description: 'Consistent accepted contributions' },
  {
    level: 4,
    label: brand.name + ' Researcher',
    description: 'Significant independently validated research',
  },
  {
    level: 5,
    label: brand.name + ' Fellow',
    description: 'Sustained exceptional contributions or foundational breakthroughs',
  },
];
export const statusLabels: Record<ContributorStatus, string> = {
  submitted: 'Submitted',
  'under-review': 'Under review',
  'information-requested': 'Awaiting information',
  recommended: 'Decision pending',
  accepted: 'Accepted',
  rejected: 'Not accepted',
  withdrawn: 'Withdrawn',
  'appeal-requested': 'Appeal requested',
};
export const availabilityOptions = [
  'Occasional contributions',
  'A few hours each week',
  'Regular collaboration',
] as const;
export const collaborationOptions = [
  'Independent contributions',
  'Collaborate with a team',
  'Either',
] as const;
export function isDiscipline(value: string): value is ContributorDiscipline {
  return contributorDisciplines.includes(value as ContributorDiscipline);
}
export function newDraft(primary: ContributorDiscipline = 'researcher'): ContributorDraft {
  return {
    disciplines: [primary],
    primary,
    expertise: { [primary]: tracks[primary].options[0] },
    trackDetails: {},
    background: '',
    evidence: '',
    interests: '',
    availability: availabilityOptions[0],
    collaboration: collaborationOptions[0],
    invitationCode: '',
    acknowledged: false,
    publicProfile: false,
  };
}
export function selectDiscipline(
  draft: ContributorDraft,
  discipline: ContributorDiscipline,
): ContributorDraft {
  const exists = draft.disciplines.includes(discipline);
  const disciplines = exists
    ? draft.disciplines.filter((d) => d !== discipline)
    : [...draft.disciplines, discipline];
  return {
    ...draft,
    disciplines,
    primary: disciplines.includes(draft.primary)
      ? draft.primary
      : (disciplines[0] ?? draft.primary),
    expertise: {
      ...draft.expertise,
      [discipline]: draft.expertise[discipline] ?? tracks[discipline].options[0],
    },
  };
}
export function validText(value: string, min = 3, max = 600) {
  return value.trim().length >= min && value.length <= max;
}
export function validateStep(draft: ContributorDraft, step: number): string | null {
  if (
    step === 0 &&
    (!draft.disciplines.length ||
      new Set(draft.disciplines).size !== draft.disciplines.length ||
      !draft.disciplines.every(isDiscipline) ||
      !draft.disciplines.includes(draft.primary))
  )
    return 'Choose at least one contribution area and a primary discipline.';
  if (
    step === 1 &&
    (!draft.disciplines.every((d) => tracks[d].options.includes(draft.expertise[d] ?? '')) ||
      !validText(draft.background, 3, 600))
  )
    return 'Choose expertise for every discipline and describe your fictional background (3–600 characters).';
  if (step === 1 && Object.values(draft.trackDetails).some((v) => v.length > 160))
    return 'Use at most 160 characters for each discipline detail.';
  if (step === 2 && draft.evidence.length > 600)
    return 'Use at most 600 characters for fictional evidence.';
  if (
    step === 3 &&
    (!validText(draft.interests, 3, 600) ||
      !availabilityOptions.some((v) => v === draft.availability) ||
      !collaborationOptions.some((v) => v === draft.collaboration))
  )
    return 'Describe your contribution interests and choose availability and collaboration preferences.';
  if (step === 4 && !draft.acknowledged) return 'Confirm that you understand the preview policies.';
  return null;
}
export function validateDraft(draft: ContributorDraft) {
  for (let i = 0; i < 5; i++) {
    const error = validateStep(draft, i);
    if (error) return error;
  }
  return null;
}
export function isOpen(status: ContributorStatus) {
  return [
    'submitted',
    'under-review',
    'information-requested',
    'recommended',
    'appeal-requested',
  ].includes(status);
}
export function canWithdraw(status: ContributorStatus) {
  return ['submitted', 'under-review', 'information-requested', 'recommended'].includes(status);
}
export const reviewTeam = [
  { id: 'casey', label: 'Casey Chen', canDecide: true },
  { id: 'riley', label: 'Riley Park', canDecide: true },
] as const;
export function reviewer(scope: ContributorScope | null) {
  return scope?.programmeId === programmeId
    ? reviewTeam.find((person) => person.id === scope.identityId)
    : undefined;
}
export function canReviewRecord(scope: ContributorScope | null, record: ContributorApplication) {
  return (
    !!reviewer(scope) &&
    scope?.identityId !== record.identityId &&
    !record.conflicts.includes(scope?.identityId ?? '') &&
    !(record.appealReview && record.decisionBy === scope?.identityId)
  );
}
export function canWorkRecord(scope: ContributorScope | null, record: ContributorApplication) {
  return canReviewRecord(scope, record) && record.assignedTo === scope?.identityId;
}
export function canDecideRecord(scope: ContributorScope | null, record: ContributorApplication) {
  return (
    canReviewRecord(scope, record) &&
    !!reviewer(scope)?.canDecide &&
    record.status === 'recommended' &&
    !!record.recommendation &&
    record.recommendation.by !== scope?.identityId
  );
}
