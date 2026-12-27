import { providers, regions, validBudget } from './goals';

export const workloads = [
  'Website or application',
  'AI training or inference',
  'Database or storage',
  'Cache or messaging',
] as const;
export type Workload = (typeof workloads)[number];
export const sizes = ['Small', 'Medium', 'Large'] as const;
export type Size = (typeof sizes)[number];
export type CostInputs = {
  workload: Workload;
  size: Size;
  provider: string;
  region: string;
  budget: string;
  hours: string;
  storage: string;
  egress: string;
};
// Arbitrary fictional teaching rates (cents). Never represent actual provider prices.
const examples: Record<Workload, { hourly: number; monthly: number; description: string }> = {
  'Website or application': { hourly: 3, monthly: 1500, description: 'General-purpose compute' },
  'AI training or inference': { hourly: 80, monthly: 42000, description: 'Accelerated compute' },
  'Database or storage': { hourly: 4, monthly: 2200, description: 'Data service' },
  'Cache or messaging': { hourly: 2, monthly: 1000, description: 'Memory-oriented service' },
};
export const defaultCostInputs: CostInputs = {
  workload: workloads[0],
  size: 'Small',
  provider: providers[0],
  region: regions[0],
  budget: '50',
  hours: '100',
  storage: '20',
  egress: '10',
};
export function smallInteger(value: string, max: number, min = 0) {
  return /^(0|[1-9]\d{0,5})$/.test(value) && Number(value) >= min && Number(value) <= max;
}
export function validCostInputs(input: CostInputs) {
  return (
    workloads.includes(input.workload) &&
    sizes.includes(input.size) &&
    providers.some((p) => p === input.provider) &&
    regions.some((r) => r === input.region) &&
    validBudget(input.budget) &&
    smallInteger(input.hours, 730, 1) &&
    smallInteger(input.storage, 100000) &&
    smallInteger(input.egress, 100000)
  );
}
export function budgetCents(value: string) {
  if (!validBudget(value)) return undefined;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export function currency(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}
type CostLine = { label: string; quantity: string; rateCents: number; cents: number };
export type CostExample = {
  title: string;
  description: string;
  commitment: string;
  lines: readonly CostLine[];
  monthlyCents: number;
  setupCents: number;
  firstMonthCents: number;
  fitsBudget: boolean;
};
export function compareCostExamples(input: CostInputs): readonly CostExample[] {
  if (!validCostInputs(input)) return [];
  const rate = examples[input.workload];
  const factor = { Small: 1, Medium: 2, Large: 4 }[input.size];
  const budget = budgetCents(input.budget)!;
  const storage = Number(input.storage),
    egress = Number(input.egress),
    hours = Number(input.hours);
  const line = (label: string, quantity: number, unit: string, rateCents: number): CostLine => ({
    label,
    quantity: quantity + ' ' + unit,
    rateCents,
    cents: quantity * rateCents,
  });
  const common = [
    line('Allocated storage', storage, 'GB/month', 10),
    line('Outbound transfer', egress, 'GB', 5),
  ];
  const plans = [
    {
      title: 'Example metered plan',
      commitment: 'Hourly usage; storage continues until removed',
      lines: [line('Compute', hours, 'hours', rate.hourly * factor), ...common],
      setupCents: 0,
    },
    {
      title: 'Example monthly plan',
      commitment: 'One full month; compute continues billing while stopped',
      lines: [line('Compute', 1, 'month', rate.monthly * factor), ...common],
      setupCents: 500,
    },
  ];
  return plans
    .map((plan) => {
      const monthlyCents = plan.lines.reduce((sum, item) => sum + item.cents, 0);
      const firstMonthCents = monthlyCents + plan.setupCents;
      return {
        ...plan,
        description: rate.description,
        monthlyCents,
        firstMonthCents,
        fitsBudget: firstMonthCents <= budget,
      };
    })
    .sort((a, b) => a.firstMonthCents - b.firstMonthCents);
}
