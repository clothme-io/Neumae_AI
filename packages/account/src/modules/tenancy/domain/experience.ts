import type { OnboardingPath, PreviewState, Product } from '@neumae/contracts';
import { resolveScope } from './workspace';
import { onboardingTargets } from './onboarding-target';

export function activeExperience(state: PreviewState): OnboardingPath | undefined {
  const selected = resolveScope(state, state.active);
  if (!selected) return undefined;
  const saved = state.interests.find((i) => i.workspaceId === selected.workspace.id);
  if (saved) return saved.path;
  // Existing synthetic identities demonstrate admitted and applicant Labs paths
  // from their personal tenant, without assigning a new workspace or grant.
  const preferred = state.identities.find((i) => i.id === state.identityId)?.defaultExperience;
  if (selected.workspace.product === 'personal') return preferred ?? 'personal';
  if (selected.workspace.product === 'cloud')
    return selected.tenant.kind === 'personal' ? 'developer' : 'team';
  if (selected.workspace.product === 'enterprise') return 'enterprise';
  return selected.tenant.kind === 'institution'
    ? 'academic'
    : preferred && onboardingTargets[preferred].product === 'labs'
      ? preferred
      : 'researcher';
}
export function productHome(product: Product) {
  return '/' + (product === 'developer' ? 'cloud' : product);
}
export function accountHome(state: PreviewState): string {
  if (!state.identityId) return '/sign-in';
  const experience = activeExperience(state);
  if (!experience) return '/onboarding';
  return productHome(onboardingTargets[experience].product);
}
