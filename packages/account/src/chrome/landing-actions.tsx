'use client';
import Link from 'next/link';
import { buttonClass } from '@neumae/ui';
import { accountHome, usePreview } from '../modules/tenancy';

export function LandingActions({
  hero = false,
  community = false,
}: {
  hero?: boolean;
  community?: boolean;
}) {
  const { state } = usePreview();
  if (state.identityId)
    return (
      <Link href={accountHome(state)} className={buttonClass('primary', hero ? 'lg' : 'md')}>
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
  return state.identityId ? (
    <Link href={accountHome(state)}>Continue to account</Link>
  ) : (
    <>
      <Link href="/sign-in">Log in</Link>
      <Link href="/sign-up">Create account</Link>
    </>
  );
}
