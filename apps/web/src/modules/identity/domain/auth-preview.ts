export const authFlows = [
  'sign-in',
  'sign-up',
  'verify-email',
  'forgot-password',
  'reset-password',
  'accept-invitation',
  'two-factor',
  'passkey',
  'recover',
  'sso',
  'session-expired',
] as const;
export type AuthFlow = (typeof authFlows)[number];
export function isAuthFlow(value: string): value is AuthFlow {
  return authFlows.includes(value as AuthFlow);
}
export function isDemoEmail(email: string) {
  return /^[a-z0-9._%+-]+@example\.test$/i.test(email.trim());
}
export function verifyDemoCode(code: string) {
  return code.trim() === '123456';
}
