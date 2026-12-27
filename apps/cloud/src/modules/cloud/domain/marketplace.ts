import { providers, regions, validBudget } from './goals';
import { markupBasisPoints, minimumMarkupPercent } from './transparent-pricing';
import { initialInfraPlan, isInfraKind, type InfraKind, type InfraPlan } from './infra-plans';
import { isEnvironment, type Environment } from './projects';

// The existing provider preferences are not integrations, catalog availability, or commercial authorization.
export const providerCandidates = providers.filter(
  (p) => p !== 'Recommend a provider' && p !== 'Other provider',
);
export type ProviderCandidate = (typeof providerCandidates)[number];
// Public supplier pages, not verified Neumae offers or reseller prices.
export const providerPricingPages: Partial<Record<ProviderCandidate, string>> = {
  Hetzner: 'https://www.hetzner.com/cloud/',
  Hostinger: 'https://www.hostinger.com/vps-hosting',
  DigitalOcean: 'https://www.digitalocean.com/pricing/droplets',
  Runpod: 'https://www.runpod.io/pricing',
  OVHcloud: 'https://www.ovhcloud.com/en/public-cloud/prices/',
  Vultr: 'https://docs.vultr.com/product-overviews/cloud-compute',
};
export function isProviderCandidate(value: string): value is ProviderCandidate {
  return providerCandidates.some((p) => p === value);
}
export type MarketplaceRequirements = {
  kind: InfraKind;
  region: string;
  budget: string;
  provider: string;
  markupPreference?: string;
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
    markupBasisPoints(input.markupPreference ?? minimumMarkupPercent) !== undefined &&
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
    markupPreference: input.markupPreference ?? minimumMarkupPercent,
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
