'use client';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonClass } from '@neumae/ui';
import { accountHome, usePreview } from '@/modules/tenancy';

export function LandingActions({ hero = false }: { hero?: boolean }) {
  const { state } = usePreview();
  if (state.identityId)
    return (
      <Link href={accountHome(state)} className={buttonClass('primary', hero ? 'lg' : 'md')}>
        Continue to account <ArrowRight size={16} />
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
        Create account {hero && <ArrowRight size={16} />}
      </Link>
      {hero && (
        <Link className={buttonClass('secondary', 'lg')} href="/sign-in">
          Log in
        </Link>
      )}
    </div>
  );
}
