import { providers, regions, validBudget } from './goals';
import { initialInfraPlan, isInfraKind, type InfraKind, type InfraPlan } from './infra-plans';
import { isEnvironment, type Environment } from './projects';

// The existing provider preferences are not integrations, catalog availability, or commercial authorization.
export const providerCandidates = providers.filter(
  (p) => p !== 'Recommend a provider' && p !== 'Other provider',
);
export type ProviderCandidate = (typeof providerCandidates)[number];
export function isProviderCandidate(value: string): value is ProviderCandidate {
  return providerCandidates.some((p) => p === value);
}
export type MarketplaceRequirements = {
  kind: InfraKind;
  region: string;
  budget: string;
  provider: string;
};
export type MarketplaceDraft = MarketplaceRequirements & {
  id: string;
  projectId: string;
  environment: Environment;
};
export function validMarketplaceRequirements(input: MarketplaceRequirements) {
  return (
    isInfraKind(input.kind) &&
    regions.some((r) => r === input.region) &&
    validBudget(input.budget) &&
    (input.provider === providers[0] || isProviderCandidate(input.provider))
  );
}
export function marketplacePlan(input: MarketplaceRequirements): InfraPlan | undefined {
  if (!validMarketplaceRequirements(input)) return;
  return {
    ...initialInfraPlan(input.kind),
    region: input.region,
    budget: input.budget,
    provider: input.provider,
    mode: input.provider === providers[0] ? 'Simple' : 'Advanced',
  };
}
export function matchMarketplaceDraft(
  draft: MarketplaceDraft | undefined,
  token: string | undefined,
  projectId: string | undefined,
  environment: string | undefined,
  kind: InfraKind,
) {
  return draft &&
    token &&
    draft.id === token &&
    draft.projectId === projectId &&
    draft.environment === environment &&
    draft.kind === kind &&
    isEnvironment(draft.environment) &&
    validMarketplaceRequirements(draft)
    ? draft
    : undefined;
}
export function filterProviderCandidates(search: string) {
  return providerCandidates.filter((p) => p.toLowerCase().includes(search.trim().toLowerCase()));
}
export function toggleProviderComparison(
  current: readonly ProviderCandidate[],
  name: ProviderCandidate,
): readonly ProviderCandidate[] {
  if (!isProviderCandidate(name)) return current;
  if (current.includes(name)) return current.filter((p) => p !== name);
  return current.length < 3 ? [...current, name] : current;
}
