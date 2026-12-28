export type StudioKey =
  | 'models'
  | 'research'
  | 'weights'
  | 'training'
  | 'experiments'
  | 'evaluation'
  | 'datasets'
  | 'compute'
  | 'proposals'
  | 'review'
  | 'releases'
  | 'contributors'
  | 'rewards'
  | 'documentation'
  | 'settings';
export const groups = [
  {
    label: 'Workspace',
    links: [
      { key: 'overview', label: 'Overview' },
      { key: 'models', label: 'Models' },
      { key: 'research', label: 'Research workspace' },
      { key: 'weights', label: 'Weight explorer' },
      { key: 'training', label: 'Training studio' },
      { key: 'experiments', label: 'Experiments' },
      { key: 'evaluation', label: 'Evaluation studio' },
      { key: 'datasets', label: 'Dataset studio' },
    ],
  },
  {
    label: 'Development',
    links: [
      { key: 'proposals', label: 'Improvement proposals' },
      { key: 'review', label: 'Scientific review' },
      { key: 'releases', label: 'Integration & releases' },
    ],
  },
  {
    label: 'Resources',
    links: [
      { key: 'compute', label: 'Compute management' },
      { key: 'contributors', label: 'Contributors' },
      { key: 'rewards', label: 'Rewards & recognition' },
      { key: 'documentation', label: 'Documentation' },
      { key: 'settings', label: 'Settings' },
    ],
  },
] as const;
export type NavigationKey = (typeof groups)[number]['links'][number]['key'];
export function workspaceHref(key: NavigationKey): string {
  return key === 'overview' ? '/workspace' : `/workspace/${key}`;
}
