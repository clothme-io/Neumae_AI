'use client';
import Link from 'next/link';
import { buttonClass } from '@neumae/ui';
import { accountHome, usePreview, useConnectedAccount } from '../modules/tenancy';

export function LandingActions({
  hero = false,
  community = false,
}: {
  hero?: boolean;
  community?: boolean;
}) {
  const { state } = usePreview();
  const connected = useConnectedAccount();
  if (connected?.enabled ? connected.state.status === 'ready' : state.identityId)
    return (
      <Link
        href={connected?.enabled ? '/workspaces' : accountHome(state)}
        className={buttonClass('primary', hero ? 'lg' : 'md')}
      >
        Continue to account
      </Link>
    );
  return (
    <div className="landing-actions">
      {!hero && (
        <Link className={buttonClass('ghost')} href="/sign-in">
          Log in
        </Link>
      )}
      <Link className={buttonClass('primary', hero ? 'lg' : 'md')} href="/sign-up">
        {community ? 'Join community' : 'Create account'}
      </Link>
    </div>
  );
}

export function FooterAccountLinks() {
  const { state } = usePreview();
  const connected = useConnectedAccount();
  return (connected?.enabled ? connected.state.status === 'ready' : state.identityId) ? (
    <Link href={connected?.enabled ? '/workspaces' : accountHome(state)}>Continue to account</Link>
  ) : (
    <>
      <Link href="/sign-in">Log in</Link>
      <Link href="/sign-up">Create account</Link>
    </>
  );
}
