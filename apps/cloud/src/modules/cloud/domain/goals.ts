export const goals = [
  {
    id: 'train',
    title: 'Train a model',
    description: 'Customize an AI model using your own data.',
    advanced: 'Model fine-tuning and GPU jobs',
    question: 'What will your model do?',
    options: [
      'Answer questions about a business',
      'Help customers',
      'Support research',
      'A custom task',
    ],
    detailLabel: 'Base model',
    details: ['Recommend a compatible open-weight model', 'Choose a model later'],
    unit: 'one training job',
  },
  {
    id: 'serve',
    title: 'Serve a model',
    description: 'Make an AI model available through an API.',
    advanced: 'Model inference endpoints',
    question: 'Who will use your model?',
    options: ['Just me', 'My team', 'Customers'],
    detailLabel: 'Model source',
    details: ['Choose a compatible model later', 'Bring my own model later'],
    unit: 'one month',
  },
  {
    id: 'app',
    title: 'Deploy an application',
    description: 'Launch your website or application online.',
    advanced: 'Container and application hosting',
    question: 'What are you deploying?',
    options: ['A website', 'A web application', 'An API or background service'],
    detailLabel: 'Source',
    details: ['Connect a code repository later', 'Use a container image later'],
    unit: 'one month',
  },
  {
    id: 'database',
    title: 'Create a database',
    description: 'Store and manage your application data.',
    advanced: 'Managed PostgreSQL',
    question: 'What are you building?',
    options: ['A development project', 'A live application', 'A business-critical service'],
    detailLabel: 'Backup preference',
    details: ['Recommend scheduled backups', 'Choose backup settings later'],
    unit: 'one month',
  },
  {
    id: 'storage',
    title: 'Create storage',
    description: 'Keep files, datasets and model checkpoints.',
    advanced: 'S3-compatible object storage',
    question: 'What will you store?',
    options: ['Application files', 'AI datasets or checkpoints', 'Backups and archives'],
    detailLabel: 'Access preference',
    details: ['Private access', 'Review sharing requirements later'],
    unit: 'one month',
  },
  {
    id: 'cache',
    title: 'Create a cache',
    description: 'Make your application respond faster.',
    advanced: 'Redis-compatible cache',
    question: 'What do you want to speed up?',
    options: ['Web application responses', 'Frequently used data', 'Background jobs'],
    detailLabel: 'Durability preference',
    details: ['Temporary cache', 'Review persistence requirements'],
    unit: 'one month',
  },
  {
    id: 'monitor',
    title: 'Set up monitoring',
    description: 'Understand performance, errors and usage.',
    advanced: 'Logs, metrics and traces',
    question: 'What do you want to monitor?',
    options: ['An application', 'An AI service', 'A server or database'],
    detailLabel: 'Signal preference',
    details: ['Metrics and health', 'Logs, metrics and traces'],
    unit: 'one month',
  },
  {
    id: 'server',
    title: 'Create a server',
    description: 'Run software on a virtual or dedicated machine.',
    advanced: 'Virtual machines and bare metal',
    question: 'What will you use the server for?',
    options: ['Development and testing', 'A live application', 'A dedicated workload'],
    detailLabel: 'Machine preference',
    details: ['Recommend resources', 'Dedicated physical hardware'],
    unit: 'one month',
  },
] as const;

export type Goal = (typeof goals)[number];
export type GoalId = Goal['id'];
export const regions = ['Recommend a region', 'Canada', 'United States', 'Europe'] as const;
export const preferences = [
  { value: 'Efficient', description: 'Minimize computing costs' },
  { value: 'Balanced', description: 'Balance cost and performance' },
  { value: 'Performance', description: 'Prioritize performance' },
] as const;
export const providers = [
  'Recommend a provider',
  'Hetzner',
  'DigitalOcean',
  'Runpod',
  'OVHcloud',
  'Vultr',
  'Hostinger',
  'Other provider',
] as const;

export function findGoal(id: string): Goal | undefined {
  return goals.find((goal) => goal.id === id);
}

export type Draft = {
  objective: string;
  detail: string;
  region: string;
  preference: string;
  budget: string;
  provider: string;
};

export function initialDraft(goal: Goal): Draft {
  return {
    objective: goal.options[0],
    detail: goal.details[0],
    region: regions[0],
    preference: preferences[1].value,
    budget: '',
    provider: providers[0],
  };
}

export function validBudget(value: string): boolean {
  // An optional preview budget is a plain decimal, never a floating-point charge.
  return /^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(value) && /[1-9]/.test(value);
}

export function validDraft(goal: Goal, draft: Draft): boolean {
  return (
    goal.options.some((option) => option === draft.objective) &&
    goal.details.some((detail) => detail === draft.detail) &&
    regions.some((region) => region === draft.region) &&
    preferences.some((preference) => preference.value === draft.preference) &&
    providers.some((provider) => provider === draft.provider) &&
    validBudget(draft.budget)
  );
}
