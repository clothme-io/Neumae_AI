import { budgetCents } from './cost-planner';
import { validBudget } from './goals';
import { budgetThresholds, type BudgetThreshold, type Project } from './projects';
export function isBudgetThreshold(value: string): value is BudgetThreshold {
  return budgetThresholds.some((threshold) => threshold === value);
}
export function updateBudgetPreference(
  project: Project,
  budget: string,
  threshold: BudgetThreshold,
): Project {
  if (project.example || !validBudget(budget) || !isBudgetThreshold(threshold)) return project;
  if (project.budget === budget && (project.budgetAlertThreshold ?? '80') === threshold)
    return project;
  return {
    ...project,
    budget,
    budgetAlertThreshold: threshold,
    events: [{ description: 'Monthly budget preference updated' }, ...project.events],
  };
}
export function totalProjectBudgets(projects: readonly Project[]): number {
  // The sum is planning information, not a workspace spending limit.
  return projects
    .filter((project) => !project.example)
    .reduce((sum, project) => sum + (budgetCents(project.budget) ?? 0), 0);
}
export const billingPeriods = ['Example current month', 'Example previous month'] as const;
export type BillingPeriod = (typeof billingPeriods)[number];
export const usageCategories = [
  'All',
  'Compute',
  'Storage',
  'Networking',
  'Managed services',
] as const;
export type UsageCategory = (typeof usageCategories)[number];
type UsageLine = {
  id: string;
  service: string;
  category: Exclude<UsageCategory, 'All'>;
  quantity: number;
  unit: string;
  rateCents: number;
};
const exampleLines: readonly UsageLine[] = [
  {
    id: 'compute',
    service: 'Web compute',
    category: 'Compute',
    quantity: 120,
    unit: 'hours',
    rateCents: 5,
  },
  {
    id: 'gpu',
    service: 'GPU compute',
    category: 'Compute',
    quantity: 20,
    unit: 'hours',
    rateCents: 80,
  },
  {
    id: 'storage',
    service: 'Object storage',
    category: 'Storage',
    quantity: 50,
    unit: 'GB-month',
    rateCents: 10,
  },
  {
    id: 'network',
    service: 'Outbound transfer',
    category: 'Networking',
    quantity: 30,
    unit: 'GB',
    rateCents: 5,
  },
  {
    id: 'db',
    service: 'Managed database',
    category: 'Managed services',
    quantity: 1,
    unit: 'month',
    rateCents: 1500,
  },
  {
    id: 'telemetry',
    service: 'Telemetry ingestion',
    category: 'Managed services',
    quantity: 12,
    unit: 'GB',
    rateCents: 10,
  },
];
export function exampleUsageLines(period: BillingPeriod, category: UsageCategory = 'All') {
  // The previous fictional period has twice the sample variable usage. Monthly line remains fixed.
  return exampleLines
    .filter((line) => category === 'All' || line.category === category)
    .map((line) => {
      const quantity =
        period === 'Example previous month' && line.unit !== 'month'
          ? line.quantity * 2
          : line.quantity;
      return { ...line, quantity, cents: quantity * line.rateCents };
    });
}
export function exampleBillingTotal(period: BillingPeriod): number {
  return exampleUsageLines(period).reduce((sum, line) => sum + line.cents, 0);
}
export function exampleBudgetStatus(period: BillingPeriod, threshold: BudgetThreshold) {
  const budget = 5000;
  const spend = exampleBillingTotal(period);
  return {
    budget,
    spend,
    percentage: Math.round((spend * 100) / budget),
    thresholdReached: spend * 100 >= budget * Number(threshold),
    overBudget: spend > budget,
  };
}
