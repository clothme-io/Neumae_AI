import type { OnboardingPath, Product, TenantKind } from '@neumae/contracts';
export const onboardingTargets: Record<OnboardingPath, { product: Product; kind: TenantKind }> = {
  'community-member': { product: 'labs', kind: 'community' },
  'evaluation-contributor': { product: 'labs', kind: 'community' },
  personal: { product: 'personal', kind: 'personal' },
  family: { product: 'personal', kind: 'personal' },
  researcher: { product: 'labs', kind: 'community' },
  engineer: { product: 'labs', kind: 'community' },
  'data-contributor': { product: 'labs', kind: 'community' },
  developer: { product: 'cloud', kind: 'personal' },
  team: { product: 'cloud', kind: 'organization' },
  enterprise: { product: 'enterprise', kind: 'institution' },
  academic: { product: 'labs', kind: 'institution' },
};
