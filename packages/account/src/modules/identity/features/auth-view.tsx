'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { brand } from '@neumae/brand';
import { Alert, Button, TextField, buttonClass } from '@neumae/ui';
import { accountHome, usePreview, useConnectedAccount } from '../../tenancy';
import { ConnectedAuth } from './connected-auth';
import {
  findPreviewIdentity,
  isDemoEmail,
  isPreviewPassword,
  verifyDemoCode,
  type AuthFlow,
} from '../domain/auth-preview';

const titles: Record<AuthFlow, { title: string; description: string }> = {
  'sign-in': {
    title: 'Welcome back',
    description: 'Log in to your ' + brand.name + ' account.',
  },
  'sign-up': {
    title: 'Create your account',
    description: 'Get started with ' + brand.name + '.',
  },
  'verify-email': {
    title: 'Verify your email',
    description: 'Enter your verification code to continue.',
  },
  'forgot-password': {
    title: 'Reset your password',
    description:
      'Password reset will be available when account services are connected. No email can be sent from this preview.',
  },
  'reset-password': {
    title: 'Reset your password',
    description: 'Password reset is not available in this preview.',
  },
  'accept-invitation': {
    title: 'Join a workspace',
    description: 'Enter your invitation code to join a workspace.',
  },
  'two-factor': {
    title: 'Two-step verification',
    description: 'This security method is not available in this preview.',
  },
  passkey: {
    title: 'Passkeys',
    description: 'This security method is not available in this preview.',
  },
  recover: {
    title: 'Account recovery',
    description: 'Account recovery is not available in this preview.',
  },
  sso: {
    title: 'Organization single sign-on',
    description: 'Organization sign-in is not available in this preview.',
  },
  'session-expired': {
    title: 'Your session has ended',
    description: 'Log in again to continue.',
  },
};

export function AuthView(props: { flow: AuthFlow; continuation?: string }) {
  const connected = useConnectedAccount();
  return connected?.enabled ? <ConnectedAuth flow={props.flow} /> : <PreviewAuthView {...props} />;
}
function PreviewAuthView({ flow, continuation }: { flow: AuthFlow; continuation?: string }) {
  const router = useRouter();
  const { state, dispatch } = usePreview();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const signup = flow === 'sign-up';
  const accountFlow = flow === 'sign-in' || signup;
  const codeFlow = flow === 'verify-email';
  const invitationFlow = flow === 'accept-invitation';
  const canSubmit = accountFlow || codeFlow || invitationFlow;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (accountFlow) {
      const candidatePassword = password;
      setPassword('');
      if (!isDemoEmail(email)) {
        setError('Use a fictional @example.test email address.');
        return;
      }
      if (!isPreviewPassword(candidatePassword)) {
        setError('Email or password is incorrect. Use your preview credentials.');
        return;
      }
      const identityId = findPreviewIdentity(state.identities, email);
      if (!signup && !identityId) {
        setError('Email or password is incorrect. Use your preview credentials.');
        return;
      }
      const result = signup
        ? dispatch({ type: 'register', id: crypto.randomUUID(), displayName, email })
        : dispatch({ type: 'sign-in', identityId: identityId! });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(signup ? '/verify-email' : (continuation ?? accountHome(result.state)));
      return;
    }
    if (codeFlow) {
      if (!verifyDemoCode(value)) {
        setError('Enter the sample code 123456.');
        return;
      }
      const result = dispatch({ type: 'verify-registration', code: value });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(accountHome(result.state));
      return;
    }
    if (invitationFlow) {
      if (!state.identityId) {
        router.push('/sign-in');
        return;
      }
      const result = dispatch({ type: 'join', code: value });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.state.active) router.push('/workspaces/' + result.state.active.workspaceId);
    }
  }

  return (
    <div className="auth-layout">
      <section className="auth-form-panel">
        <div className="auth-heading">
          <h1>{titles[flow].title}</h1>
          <p>{titles[flow].description}</p>
        </div>
        {accountFlow && (
          <p className="auth-preview-note">
            Preview only. Use an @example.test email and the test password, not real credentials.
            {signup ? ' Accounts exist only during this browser session.' : ''}
          </p>
        )}
        {canSubmit ? (
          <form className="auth-form" onSubmit={submit} noValidate>
            {accountFlow && (
              <>
                {signup && (
                  <TextField
                    id="account-name"
                    label="Full name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Jamie Example"
                    autoComplete="off"
                    required
                    maxLength={64}
                  />
                )}
                <TextField
                  id="account-email"
                  label="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.test"
                  type="email"
                  autoComplete="off"
                  required
                />
                <TextField
                  id="account-password"
                  label="Password"
                  type="password"
                  autoComplete="off"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {!signup && (
                  <Link className="auth-forgot text-link" href="/forgot-password">
                    Forgot password?
                  </Link>
                )}
              </>
            )}
            {codeFlow && state.pendingIdentity && (
              <p className="muted-copy">Verifying {state.pendingIdentity.email}</p>
            )}
            {codeFlow && !state.pendingIdentity && (
              <Alert tone="warning" title="No pending account">
                <Link href="/sign-up">Create an account first</Link>.
              </Alert>
            )}
            {codeFlow && (
              <TextField
                id="auth-value"
                label="Verification code"
                hint="Preview code: 123456. No email was sent."
                inputMode="numeric"
                maxLength={6}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            )}
            {invitationFlow && (
              <TextField
                id="auth-value"
                label="Invitation code"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                hint="Preview invitation: RESEARCH-DEMO."
                required
              />
            )}
            {error && <Alert tone="danger" title={error} announce />}
            <Button type="submit" size="lg" disabled={codeFlow && !state.pendingIdentity}>
              {signup
                ? 'Continue to verification'
                : flow === 'sign-in'
                  ? 'Log in'
                  : invitationFlow
                    ? 'Accept invitation'
                    : 'Continue'}
            </Button>
          </form>
        ) : (
          <Link className={buttonClass()} href="/sign-in">
            Back to login
          </Link>
        )}
        {accountFlow ? (
          <p className="auth-links">
            {signup ? 'Already have an account? ' : 'New to ' + brand.name + '? '}
            <Link href={signup ? '/sign-in' : '/sign-up'}>
              {signup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        ) : canSubmit ? (
          <Link className="text-link auth-back-link" href="/sign-in">
            Back to login
          </Link>
        ) : null}
      </section>
    </div>
  );
}
