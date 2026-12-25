import { contributorDisciplines } from '@neumae/contracts';

// Only static, same-app destinations can be carried through sign-in. Never
// copy private record IDs, arbitrary query strings or external URLs.
const destinations = [
  '/personal',
  '/cloud',
  '/developer',
  '/enterprise',
  '/labs',
  '/workspaces',
  '/account/profile',
  '/account/security',
  '/account/sessions',
  '/labs/contributors',
  '/labs/contributors/application',
  '/labs/contributors/profile',
  '/labs/releases',
  '/labs/review/contributors',
  '/labs/research',
  '/labs/research/mine',
  '/labs/research/new',
  '/labs/datasets',
  '/labs/datasets/mine',
  '/labs/datasets/new',
  '/labs/datasets/opportunities',
  '/labs/datasets/review',
  '/labs/datasets/contributions',
  '/labs/proposals',
  '/labs/proposals/mine',
  '/labs/proposals/new',
  '/labs/proposals/review',
] as const;

// These directory views stay usable without an account.
const publicDirectories = new Set<string>(['/labs/research', '/labs/datasets', '/labs/proposals']);

export function guestWorkspaceDestination(path: string): string | undefined {
  if (publicDirectories.has(path)) return undefined;
  if (destinations.some((route) => route === path)) return path;
  if (path.startsWith('/workspaces/')) return '/workspaces';
  if (path.startsWith('/account/')) return '/account/profile';
  if (path.startsWith('/labs/releases/')) return '/labs/releases';
  if (path.startsWith('/labs/proposals/')) return '/labs/proposals';
  // Public research and dataset summaries remain browsable. Their scoped
  // collaboration and editing sections require an identity.
  if (/^\/labs\/research\/[^/]+\/(?!overview$).+/.test(path)) return '/labs/research';
  if (/^\/labs\/datasets\/[^/]+\/(studio|import|quality|settings)(\/|$)/.test(path))
    return '/labs/datasets';
  return undefined;
}

export function signInHref(destination: string): string {
  return '/sign-in?' + new URLSearchParams({ next: destination }).toString();
}

export function resolveSignInContinuation(next: unknown, track?: unknown, invited?: unknown) {
  if (next === 'contributor') {
    const query = new URLSearchParams();
    if (
      typeof track === 'string' &&
      contributorDisciplines.some((discipline) => discipline === track)
    )
      query.set('track', track);
    if (invited === '1') query.set('invited', '1');
    return '/contribute/apply' + (query.size ? '?' + query.toString() : '');
  }
  return typeof next === 'string' && destinations.some((route) => route === next)
    ? next
    : undefined;
}
