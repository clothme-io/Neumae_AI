import { it, expect } from 'vitest';
import {
  guestWorkspaceDestination,
  resolveSignInContinuation,
  signInHref,
} from './workspace-entry';

it('requires login for private product entry and preserves safe destinations', () => {
  for (const path of ['/cloud', '/personal', '/enterprise', '/developer', '/labs', '/workspaces']) {
    expect(guestWorkspaceDestination(path)).toBe(path);
    expect(
      resolveSignInContinuation(
        new URL(signInHref(path), 'https://example.test').searchParams.get('next'),
      ),
    ).toBe(path);
  }
  expect(guestWorkspaceDestination('/workspaces/private-id/settings')).toBe('/workspaces');
  expect(guestWorkspaceDestination('/labs/releases/private-id')).toBe('/labs/releases');
  expect(guestWorkspaceDestination('/labs/research/private-id/experiments/1')).toBe(
    '/labs/research',
  );
});

it('keeps public discovery open and rejects unsafe continuation destinations', () => {
  for (const path of [
    '/project',
    '/labs/models',
    '/labs/models/text-reference',
    '/labs/playground',
    '/labs/research',
    '/labs/datasets',
    '/labs/proposals',
  ]) {
    expect(guestWorkspaceDestination(path)).toBeUndefined();
  }
  for (const next of [
    'https://example.org',
    '//example.org',
    '/workspaces/private-id',
    '/cloud?redirect=elsewhere',
    '/sign-in',
    ['cloud'],
  ]) {
    expect(resolveSignInContinuation(next)).toBeUndefined();
  }
  expect(resolveSignInContinuation('contributor', 'data-contributor', '1')).toBe(
    '/contribute/apply?track=data-contributor&invited=1',
  );
});
