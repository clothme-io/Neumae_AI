'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Card, buttonClass } from '@neumae/ui';
import { useContributor } from '../contributor-programme/context';

export function ModelContributionAction() {
  const { profile, applicant } = useContributor();
  if (profile) return null;
  return (
    <Link
      href={applicant ? '/labs/contributors/application' : '/contribute'}
      className={buttonClass('secondary')}
    >
      {applicant ? 'Track application' : 'Become a contributor'}
    </Link>
  );
}

export function ModelContributionBanner({ children }: { children: ReactNode }) {
  const { profile, applicant } = useContributor();
  if (profile || applicant) return null;
  return (
    <Card className="release-contribute labs-contribution-banner">
      {children}
      <Link href="/contribute" className={buttonClass('primary')}>
        Explore contribution
      </Link>
    </Card>
  );
}
