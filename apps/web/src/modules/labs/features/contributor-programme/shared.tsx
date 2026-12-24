import Link from 'next/link';
import { Alert, Badge, buttonClass } from '@neumae/ui';
import type { ContributorStatus } from '@neumae/contracts';
import { statusLabels } from '../../domain/contributors';
export function StatusBadge({ status }: { status: ContributorStatus }) {
  return (
    <Badge
      tone={
        status === 'accepted'
          ? 'success'
          : status === 'rejected'
            ? 'danger'
            : status === 'withdrawn'
              ? 'neutral'
              : status === 'information-requested'
                ? 'warning'
                : 'info'
      }
    >
      {statusLabels[status]}
    </Badge>
  );
}
export function PreviewNotice() {
  return (
    <Alert title="Development preview" tone="info">
      Use fictional information only. No applications, evidence, emails, membership or payments are
      processed outside this browser. Changes reset on refresh or sign-in.
    </Alert>
  );
}
export function SignInNotice({ href = '/sign-in' }: { href?: string } = {}) {
  return (
    <div className="onboard-narrow">
      <h1>Choose a demo identity</h1>
      <p className="lead">Sign in to explore a private programme experience in this preview.</p>
      <Link href={href} className={buttonClass()}>
        Sign in to demo
      </Link>
    </div>
  );
}
export function ProgrammeLinks() {
  return (
    <nav className="contributor-links" aria-label="Contributor programme navigation">
      <Link href="/contribute">Programme</Link>
      <Link href="/labs/contributors/application">My application</Link>
      <Link href="/labs/contributors">Contributor dashboard</Link>
    </nav>
  );
}
