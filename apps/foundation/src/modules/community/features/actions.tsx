'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonClass } from '@neumae/ui';
import { useContributor } from '@/modules/labs/client';

export function ContributionAction({ label = 'Become a contributor' }: { label?: string }) {
  const { profile, applicant } = useContributor();
  const href = profile
    ? '/labs/contributors'
    : applicant
      ? '/labs/contributors/application'
      : '/contribute';
  return (
    <Link href={href} className={buttonClass('primary', 'md', 'community-action')}>
      {profile ? 'Open contributor workspace' : applicant ? 'Track application' : label}
      <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}
