import { onboardingPaths, type OnboardingPath, type OnboardingDraft } from '@neumae/contracts';
export const paths: Record<
  OnboardingPath,
  {
    title: string;
    description: string;
    focusLabel: string;
    options: readonly string[];
    preferenceLabel: string;
    preferenceOptions: readonly string[];
    defaultName: string;
  }
> = {
  'community-member': {
    title: 'Community member',
    description: 'Follow the project and participate in public discussions.',
    focusLabel: 'What interests you?',
    options: ['Follow the project', 'Community discussions', 'Learning about AI'],
    preferenceLabel: 'Participation',
    preferenceOptions: ['Explore the community', 'Learn about contributing'],
    defaultName: 'Community workspace',
  },
  'evaluation-contributor': {
    title: 'Evaluation contributor',
    description: 'Help evaluate intelligence and improve model safety.',
    focusLabel: 'Evaluation focus',
    options: ['Model quality', 'Safety', 'Reproducibility'],
    preferenceLabel: 'Experience',
    preferenceOptions: ['Research', 'Engineering', 'Subject expertise', 'Learning'],
    defaultName: 'Evaluation workspace',
  },
  personal: {
    title: 'Personal',
    description: 'Use AI in your everyday life',
    focusLabel: 'What would you like help with?',
    options: ['Everyday tasks', 'Learning', 'Writing and creativity', 'Work and productivity'],
    preferenceLabel: 'Memory preference',
    preferenceOptions: ['Ask before remembering', 'Keep memory off'],
    defaultName: 'Personal workspace',
  },
  family: {
    title: 'Family',
    description: 'Explore intelligence for your household',
    focusLabel: 'What would your household like to do?',
    options: ['Learning together', 'Organize household activities', 'Everyday help'],
    preferenceLabel: 'Household profile setup',
    preferenceOptions: ['Independent profiles later', 'Start with my personal profile'],
    defaultName: 'Personal workspace',
  },
  researcher: {
    title: 'Researcher',
    description: 'Experiment and advance AI research',
    focusLabel: 'Research discipline',
    options: [
      'Model architecture',
      'Evaluation and alignment',
      'Training and optimization',
      'Applied AI',
    ],
    preferenceLabel: 'Current experience',
    preferenceOptions: [
      'Academic research',
      'Industry research',
      'Independent research',
      'Learning',
    ],
    defaultName: 'Research workspace',
  },
  engineer: {
    title: 'Engineer',
    description: 'Improve models and infrastructure',
    focusLabel: 'Engineering discipline',
    options: [
      'Model engineering',
      'Distributed systems',
      'Inference optimization',
      'Developer tools',
    ],
    preferenceLabel: 'Primary language',
    preferenceOptions: ['Python', 'Rust', 'TypeScript', 'Other'],
    defaultName: 'Engineering workspace',
  },
  'data-contributor': {
    title: 'Data contributor',
    description: 'Create, annotate and validate datasets',
    focusLabel: 'Contribution area',
    options: [
      'Dataset creation',
      'Annotation and labeling',
      'Human preference evaluation',
      'Validation and quality assurance',
    ],
    preferenceLabel: 'Subject expertise',
    preferenceOptions: [
      'Languages and writing',
      'Science and mathematics',
      'Professional expertise',
      'General knowledge',
    ],
    defaultName: 'Data contribution workspace',
  },
  developer: {
    title: 'Developer',
    description: 'Build and deploy applications and APIs',
    focusLabel: 'What are you building?',
    options: ['Web application', 'API or service', 'AI integration', 'Personal project'],
    preferenceLabel: 'Deployment interest',
    preferenceOptions: ['Application hosting', 'AI inference', 'Development environments'],
    defaultName: 'Developer workspace',
  },
  team: {
    title: 'Startup or team',
    description: 'Build together in an organization',
    focusLabel: 'Organization type',
    options: ['Startup', 'Small business', 'Product team', 'Nonprofit'],
    preferenceLabel: 'Primary interest',
    preferenceOptions: [
      'Train models',
      'Serve intelligence',
      'Improve intelligence',
      'Application deployment',
      'Shared computing',
    ],
    defaultName: 'Team workspace',
  },
  enterprise: {
    title: 'Enterprise',
    description: 'Build private institutional intelligence',
    focusLabel: 'Primary industry',
    options: [
      'Technology',
      'Finance',
      'Healthcare',
      'Government and public services',
      'Academic and research institution',
      'Other',
    ],
    preferenceLabel: 'Primary use case',
    preferenceOptions: [
      'Private Living Models',
      'Enterprise AI applications',
      'Dedicated computing',
      'Data governance',
    ],
    defaultName: 'Enterprise workspace',
  },
  academic: {
    title: 'Academic institution',
    description: 'Research and teach with AI',
    focusLabel: 'Institution type',
    options: ['University', 'College', 'Research institute', 'School'],
    preferenceLabel: 'Primary use case',
    preferenceOptions: [
      'Research collaboration',
      'Education',
      'Model evaluation',
      'Dataset research',
    ],
    defaultName: 'Academic workspace',
  },
};
export function isOnboardingPath(value: string): value is OnboardingPath {
  return onboardingPaths.includes(value as OnboardingPath);
}
export function draftFor(path: OnboardingPath): OnboardingDraft {
  const item = paths[path];
  return {
    path,
    workspaceName: item.defaultName,
    focus: item.options[0],
    preference: item.preferenceOptions[0],
  };
}
export type WizardState =
  | { step: 'choose'; draft: OnboardingDraft | null }
  | { step: 'configure' | 'review'; draft: OnboardingDraft }
  | { step: 'complete'; draft: OnboardingDraft; workspaceId: string };
export type WizardEvent =
  | { type: 'select'; path: OnboardingPath }
  | { type: 'edit'; draft: OnboardingDraft }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'finish'; workspaceId: string };
export function wizardReducer(state: WizardState, event: WizardEvent): WizardState {
  if (event.type === 'select' && state.step === 'choose')
    return { step: 'choose', draft: draftFor(event.path) };
  if (event.type === 'edit' && state.step === 'configure' && event.draft.path === state.draft.path)
    return { step: 'configure', draft: event.draft };
  if (event.type === 'next') {
    if (state.step === 'choose' && state.draft) return { step: 'configure', draft: state.draft };
    if (
      state.step === 'configure' &&
      state.draft.workspaceName.trim().length >= 2 &&
      state.draft.workspaceName.trim().length <= 64
    )
      return { step: 'review', draft: state.draft };
  }
  if (event.type === 'back') {
    if (state.step === 'configure') return { step: 'choose', draft: state.draft };
    if (state.step === 'review') return { step: 'configure', draft: state.draft };
  }
  if (event.type === 'finish' && state.step === 'review')
    return { step: 'complete', draft: state.draft, workspaceId: event.workspaceId };
  return state;
}
