'use client';
import Link from 'next/link';
import { useState } from 'react';
import { brand } from '@neumae/brand';
import { Button, Alert, TextField, buttonClass } from '@neumae/ui';
import { useConnectedAccount } from '../../tenancy';
import { useRouter } from 'next/navigation';
import type { AuthFlow } from '../domain/auth-preview';
export function ConnectedAuth({ flow }: { flow: AuthFlow }) {
  const connected = useConnectedAccount();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signup = flow === 'sign-up';
  const accept = flow === 'accept-invitation';
  const registration = process.env.NEXT_PUBLIC_NEUMAE_REGISTRATION_ENABLED === 'true';
  return (
    <div className="auth-layout">
      <section className="auth-form-panel">
        <div className="auth-heading">
          <h1>{accept ? 'Join a workspace' : signup ? 'Create your account' : 'Welcome back'}</h1>
          <p>
            {accept
              ? 'Enter the invitation issued by your organization.'
              : signup
                ? 'Get started with ' + brand.name + '.'
                : 'Log in to your ' + brand.name + ' account.'}
          </p>
        </div>
        {accept ? (
          connected?.state.status === 'ready' ? (
            <form
              className="auth-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                try {
                  await connected.repository.accept(code);
                  await connected.refresh();
                  router.push('/workspaces');
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Unable to join workspace');
                } finally {
                  setBusy(false);
                }
              }}
            >
              <TextField
                id="invitation-code"
                label="Invitation code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                maxLength={64}
              />
              <Button type="submit" disabled={busy}>
                Accept invitation
              </Button>
            </form>
          ) : (
            <Link className={buttonClass()} href="/sign-in">
              Log in first
            </Link>
          )
        ) : signup && !registration ? (
          <Alert title="Registration is not open yet">
            Account access is currently limited to authorized development users.
          </Alert>
        ) : (
          <a
            href={'/api/account/auth/' + (signup ? 'register' : 'login')}
            className={buttonClass('primary', 'lg')}
          >
            {signup ? 'Create account' : 'Log in'}
          </a>
        )}
        {error && <Alert tone="danger" title={error} announce />}
        {!accept && (
          <p className="auth-links">
            {signup ? 'Already have an account? ' : 'New to ' + brand.name + '? '}
            <Link href={signup ? '/sign-in' : '/sign-up'}>
              {signup ? 'Log in' : 'Create account'}
            </Link>
          </p>
        )}
        {!accept && !signup && (
          <p className="muted-copy">
            Password recovery and verification are handled on the secure sign-in screen.
          </p>
        )}
      </section>
    </div>
  );
}
