'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, KeyRound, Mail, Lock, Building2, UserRound } from 'lucide-react';
import { brand } from '@neumae/brand';
import { Alert, Button, Field, Select, TextField, buttonClass } from '@neumae/ui';
import { accountHome, usePreview } from '@/modules/tenancy';
import { isDemoEmail, verifyDemoCode, type AuthFlow } from '../domain/auth-preview';
const titles: Record<AuthFlow, { title: string; description: string }> = {
  'sign-in': {
    title: 'Welcome back',
    description: 'Choose a fictional identity to explore your workspace.',
  },
  'sign-up': {
    title: 'Create your account',
    description: 'Create a fictional account, then personalize your experience.',
  },
  'verify-email': {
    title: 'Verify your email',
    description: 'Enter the sample verification code to preview the next step.',
  },
  'forgot-password': {
    title: 'Reset your password',
    description: 'Preview requesting a password reset. No email is sent.',
  },
  'reset-password': {
    title: 'Choose a new password',
    description: 'Preview the reset screen. Do not enter a real password.',
  },
  'accept-invitation': {
    title: 'Join a workspace',
    description: 'Accept a synthetic invitation to Research Collective.',
  },
  'two-factor': {
    title: 'Two-step verification',
    description: 'Preview a verification step using the sample code.',
  },
  passkey: {
    title: 'Sign in with a passkey',
    description: 'Passkey registration and authentication require the backend identity service.',
  },
  recover: {
    title: 'Recover your account',
    description: 'Preview requesting account recovery with a synthetic email.',
  },
  sso: {
    title: 'Organization single sign-on',
    description: 'Preview the organization discovery screen. No identity provider is contacted.',
  },
  'session-expired': {
    title: 'Your session has ended',
    description: 'Return to the sign-in screen to start another local preview.',
  },
};
export function AuthView({ flow, continuation }: { flow: AuthFlow; continuation?: string }) {
  const router = useRouter();
  const { state, dispatch } = usePreview();
  const [identity, setIdentity] = useState('alex');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [samplePassword, setSamplePassword] = useState('demo-password');
  const [value, setValue] = useState(flow === 'accept-invitation' ? 'RESEARCH-DEMO' : '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const accountFlow = flow === 'sign-in' || flow === 'sign-up';
  const codeFlow = flow === 'verify-email' || flow === 'two-factor';
  const emailFlow = flow === 'forgot-password' || flow === 'recover' || flow === 'sso';
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (accountFlow) {
      if (samplePassword !== 'demo-password') {
        setError('Use only the sample password demo-password.');
        return;
      }
      const result =
        flow === 'sign-up'
          ? dispatch({ type: 'register', id: crypto.randomUUID(), displayName, email })
          : dispatch({ type: 'sign-in', identityId: identity });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(
        flow === 'sign-up' ? '/verify-email' : (continuation ?? accountHome(result.state)),
      );
      return;
    }
    if (codeFlow) {
      if (!verifyDemoCode(value)) {
        setError('Enter the sample code 123456.');
        return;
      }
      if (flow === 'verify-email') {
        const result = dispatch({ type: 'verify-registration', code: value });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.push(accountHome(result.state));
      } else {
        router.push(accountHome(state));
      }
      return;
    }
    if (emailFlow) {
      if (!isDemoEmail(value)) {
        setError('Use a fictional @example.test email address.');
        return;
      }
      if (flow === 'forgot-password') {
        router.push('/reset-password');
        return;
      }
      setNotice(
        flow === 'sso'
          ? 'Organization discovery preview completed. No provider is connected.'
          : 'Recovery request previewed. No email was sent.',
      );
      return;
    }
    if (flow === 'reset-password') {
      if (value !== 'demo-password') {
        setError('Use only the sample value demo-password.');
        return;
      }
      router.push('/sign-in');
      return;
    }
    if (flow === 'accept-invitation') {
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
  const content = titles[flow];
  return (
    <div className="auth-layout">
      <div className="auth-intro">
        <div className="auth-intro-inner">
          <div className="auth-lock">
            <ShieldCheck size={30} />
          </div>
          <h2>
            One identity.
            <br />
            Every possibility.
          </h2>
          <p>
            Move between your personal intelligence, research and organization workspaces with a
            single {brand.name} account.
          </p>
          <div className="auth-boundaries">
            <span>
              <UserRound size={17} /> Personal intelligence
            </span>
            <span>
              <Building2 size={17} /> Independent organizations
            </span>
            <span>
              <Lock size={17} /> Scoped access
            </span>
          </div>
        </div>
        <p className="auth-intro-foot">Intelligence built by the world, for the world.</p>
      </div>
      <section className="auth-form-panel">
        <div className="auth-heading">
          <h1>{content.title}</h1>
          <p>{content.description}</p>
        </div>
        <Alert title="Local preview" tone="info">
          No credentials, messages, passkeys or authentication requests are submitted.
        </Alert>
        {flow === 'passkey' || flow === 'session-expired' ? (
          <div className="auth-form">
            {flow === 'passkey' && (
              <Alert title="Not connected" tone="neutral" icon={<KeyRound size={18} />}>
                Passkeys will be enabled after identity integration.
              </Alert>
            )}
            <Link className={buttonClass()} href="/sign-in">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form className="auth-form" onSubmit={submit} noValidate>
            {accountFlow && (
              <>
                {flow === 'sign-up' ? (
                  <>
                    <TextField
                      id="fictional-name"
                      label="Fictional full name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Jamie Example"
                      required
                      maxLength={64}
                    />
                    <TextField
                      id="fictional-email"
                      label="Fictional email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jamie@example.test"
                      type="email"
                      hint="Use a new @example.test address, not your actual email."
                      required
                    />
                  </>
                ) : (
                  <>
                    <Field id="demo-identity" label="Demo identity">
                      <Select
                        id="demo-identity"
                        value={identity}
                        onChange={(e) => setIdentity(e.target.value)}
                      >
                        {state.identities
                          .filter((i) => i.defaultExperience)
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.displayName} · {i.email}
                              {['casey', 'riley'].includes(i.id) ? ' · programme reviewer' : ''}
                            </option>
                          ))}
                      </Select>
                    </Field>
                    <TextField
                      id="demo-email"
                      label="Email address"
                      type="email"
                      readOnly
                      value={state.identities.find((i) => i.id === identity)?.email ?? ''}
                      hint="Fixed fictional email address."
                    />
                  </>
                )}
                <TextField
                  id="demo-password"
                  label="Sample password"
                  type="password"
                  autoComplete="off"
                  value={samplePassword}
                  onChange={(e) => setSamplePassword(e.target.value)}
                  error={error || undefined}
                  hint="Use only demo-password. Do not enter real credentials."
                  required
                />
                <div className="auth-methods">
                  <span>
                    <Mail size={15} /> Email/password
                  </span>
                  <span>
                    <KeyRound size={15} /> Passkey
                  </span>
                  <span>
                    <Building2 size={15} /> Enterprise SSO
                  </span>
                </div>
                <p className="muted-copy">
                  This form accepts only sample credentials. The configuration screens below
                  demonstrate future methods.
                </p>
              </>
            )}
            {flow === 'verify-email' && state.pendingIdentity && (
              <p className="muted-copy">Verifying {state.pendingIdentity.email}</p>
            )}
            {flow === 'verify-email' && !state.pendingIdentity && (
              <Alert tone="warning" title="No pending demo account">
                <Link href="/sign-up">Create an account first</Link>.
              </Alert>
            )}
            {codeFlow && (
              <TextField
                id="auth-value"
                label="Verification code"
                hint="Sample code: 123456"
                inputMode="numeric"
                maxLength={6}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                error={error || undefined}
                required
              />
            )}
            {emailFlow && (
              <TextField
                id="auth-value"
                label={flow === 'sso' ? 'Organization email' : 'Demo email'}
                type="email"
                hint="Use an address ending in @example.test."
                placeholder="alex@example.test"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                error={error || undefined}
                required
              />
            )}
            {flow === 'reset-password' && (
              <TextField
                id="auth-value"
                label="Sample new password"
                type="password"
                autoComplete="off"
                hint="Type the literal sample demo-password only."
                value={value}
                onChange={(e) => setValue(e.target.value)}
                error={error || undefined}
                required
              />
            )}
            {flow === 'accept-invitation' && (
              <TextField
                id="auth-value"
                label="Invitation code"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                error={error || undefined}
                hint="RESEARCH-DEMO is a fictional, reusable preview invitation."
                required
              />
            )}
            {error && accountFlow && <Alert tone="danger" title={error} announce />}
            {notice && <Alert tone="success" title={notice} announce />}
            <Button
              type="submit"
              size="lg"
              disabled={flow === 'verify-email' && !state.pendingIdentity}
            >
              {accountFlow
                ? flow === 'sign-up'
                  ? 'Continue to verification'
                  : 'Enter demo workspace'
                : flow === 'accept-invitation'
                  ? 'Accept demo invitation'
                  : 'Continue'}
              <ArrowRight size={16} />
            </Button>
          </form>
        )}
        {accountFlow ? (
          <div className="auth-links">
            <Link href={flow === 'sign-in' ? '/sign-up' : '/sign-in'}>
              {flow === 'sign-in' ? 'Create an account' : 'Already have an account? Sign in'}
            </Link>
            <Link href="/forgot-password">Forgot password?</Link>
            <Link href="/passkey">Passkey</Link>
            <Link href="/sso">Organization SSO</Link>
            <Link href="/two-factor">Two-step verification</Link>
            <Link href="/recover">Account recovery</Link>
          </div>
        ) : (
          flow !== 'session-expired' &&
          flow !== 'passkey' && (
            <Link className="text-link" href="/sign-in">
              Back to sign in
            </Link>
          )
        )}
      </section>
    </div>
  );
}
