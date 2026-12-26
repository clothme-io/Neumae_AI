import type { OnboardingPath, Product } from '@neumae/contracts';
export type Surface = 'foundation' | 'cloud';
export const surfacePaths: Record<Surface, readonly OnboardingPath[]> = {
  foundation: [
    'community-member',
    'researcher',
    'engineer',
    'data-contributor',
    'evaluation-contributor',
    'academic',
  ],
  cloud: ['personal', 'family', 'developer', 'team', 'enterprise'],
};
export function surfaceAllowsPath(surface: Surface, path: string): path is OnboardingPath {
  return surfacePaths[surface].some((entry) => entry === path);
}
export function surfaceAllowsProduct(surface: Surface, product: Product): boolean {
  return surface === 'foundation' ? product === 'labs' : product !== 'labs';
}
export function surfaceAllowsContinuation(surface: Surface, href: string): boolean {
  if (surface === 'foundation') return !/^\/(personal|cloud|developer|enterprise)(\/|$)/.test(href);
  return !/^\/(labs|contribute)(\/|$)/.test(href);
}
