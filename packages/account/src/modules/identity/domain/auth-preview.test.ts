import { it, expect } from 'vitest';
import {
  isDemoEmail,
  verifyDemoCode,
  isAuthFlow,
  findPreviewIdentity,
  isPreviewPassword,
} from './auth-preview';
it('validates only synthetic addresses and codes', () => {
  expect(isDemoEmail('alex@example.test')).toBe(true);
  expect(isDemoEmail('alex@example.com')).toBe(false);
  expect(verifyDemoCode('123456')).toBe(true);
  expect(verifyDemoCode('123457')).toBe(false);
  expect(isAuthFlow('sign-in')).toBe(true);
  expect(isAuthFlow('unknown')).toBe(false);
});

it('matches only seeded test accounts by normalized email and the test password', () => {
  const identities = [
    { id: 'alex', email: 'alex@example.test', defaultExperience: 'personal' },
    { id: 'new', email: 'new@example.test' },
  ];
  expect(findPreviewIdentity(identities, ' ALEX@example.test ')).toBe('alex');
  expect(findPreviewIdentity(identities, 'alex@example.com')).toBeUndefined();
  expect(findPreviewIdentity(identities, 'unknown@example.test')).toBeUndefined();
  expect(findPreviewIdentity(identities, 'new@example.test')).toBeUndefined();
  expect(isPreviewPassword('demo-password')).toBe(true);
  expect(isPreviewPassword('wrong')).toBe(false);
});
