import { brand } from '@neumae/brand';

/** Public planning record only. No identity, tenant, experimental or private fixture data. */
export const flagship = {
  name: brand.community.flagshipName,
  publicTitle: brand.community.flagshipPublicTitle,
  developmentStatus: 'Under development',
  stage: 'Founding phase',
  released: false,
  licensing: 'Licensing pending',
  milestone: 'Establish our first baseline',
} as const;

export const milestones = [
  { id: 'architecture', name: 'Architecture', description: 'Define the first model design.' },
  { id: 'data', name: 'Training data', description: 'Prepare rights-cleared datasets.' },
  { id: 'baseline', name: 'Baseline', description: 'Train and document the first baseline.' },
  { id: 'evaluation', name: 'Evaluation', description: 'Reproduce results and assess safety.' },
  { id: 'release', name: 'Release', description: 'Publish an independently authorized version.' },
] as const;

export const workstreams = [
  {
    id: 'research',
    name: 'Research',
    description: 'Explore reasoning, learning and scientific questions.',
    track: 'researcher',
  },
  {
    id: 'engineering',
    name: 'Engineering',
    description: 'Design model systems and training methods.',
    track: 'engineer',
  },
  {
    id: 'data',
    name: 'Data & knowledge',
    description: 'Share, curate and validate subject expertise.',
    track: 'data-contributor',
  },
  {
    id: 'evaluation',
    name: 'Evaluation & safety',
    description: 'Develop tests and reproduce research findings.',
    track: 'researcher',
  },
] as const;

export const foundingDecisions = [
  {
    id: 'standards',
    title: 'Open intelligence standards',
    description: 'Improvement proposals and independent review.',
    policy: 'Open Intelligence Standards & Improvement Proposals',
  },
  {
    id: 'architecture',
    title: 'Model development principles',
    description: 'Architecture, training and continuous learning.',
    policy: 'Model Architecture, Training & Continuous Learning',
  },
  {
    id: 'contributor',
    title: 'Contributor programme',
    description: 'Compute, recognition and funded rewards.',
    policy: 'Contributor Rewards, Compute and Shared Success Programme',
  },
] as const;

export const publicSections = [
  'roadmap',
  'improvements',
  'research',
  'datasets',
  'contributors',
  'releases',
  'discussions',
  'working-groups',
  'standards',
  'activity',
  'contribute',
] as const;
export type PublicSection = 'overview' | (typeof publicSections)[number];
export function isPublicSection(value: string): value is (typeof publicSections)[number] {
  return publicSections.some((section) => section === value);
}
// Retain unfinished sections and their content; one switch controls public discovery and routing.
export const communitySectionAvailability = {
  roadmap: false,
  improvements: false,
} as const;

export function isCommunitySectionAvailable(section: string): boolean {
  if (section === 'roadmap' || section === 'improvements')
    return communitySectionAvailability[section];
  return true;
}

export function publicProjectHref(section: PublicSection = 'overview') {
  return section === 'overview' ? '/project' : `/project/${section}`;
}

export const homeSections = [
  'overview',
  'models',
  'roadmap',
  'improvements',
  'contributors',
  'working-groups',
  'discussions',
] as const;
export type HomeSection = (typeof homeSections)[number];
export function parseHomeSection(value: unknown): HomeSection {
  return (
    homeSections.find((section) => section === value && isCommunitySectionAvailable(section)) ??
    'overview'
  );
}
export function publicHomeHref(section: HomeSection) {
  return section === 'overview' ? '/' : '/?tab=' + section;
}
