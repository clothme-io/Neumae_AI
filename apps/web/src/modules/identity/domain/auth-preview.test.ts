import { it, expect } from 'vitest';
import { isDemoEmail, verifyDemoCode, isAuthFlow } from './auth-preview';
it('validates only synthetic addresses and codes', () => {
  expect(isDemoEmail('alex@example.test')).toBe(true);
  expect(isDemoEmail('alex@example.com')).toBe(false);
  expect(verifyDemoCode('123456')).toBe(true);
  expect(verifyDemoCode('123457')).toBe(false);
  expect(isAuthFlow('sign-in')).toBe(true);
  expect(isAuthFlow('unknown')).toBe(false);
});
