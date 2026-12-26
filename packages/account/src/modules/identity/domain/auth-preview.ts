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

// These functions are for local UI fixtures only; they never authorize a real account.
export function isPreviewPassword(password: string) {
  return password === 'demo-password';
}
export function findPreviewIdentity(
  identities: readonly { id: string; email: string; defaultExperience?: string }[],
  email: string,
) {
  if (!isDemoEmail(email)) return undefined;
  const normalizedEmail = email.trim().toLowerCase();
  return identities.find((i) => i.defaultExperience && i.email.toLowerCase() === normalizedEmail)
    ?.id;
}
