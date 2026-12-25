'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserRound, LogOut } from 'lucide-react';
import { Button, Card, EmptyState, buttonClass } from '@neumae/ui';
import { usePreview } from '@/modules/tenancy';

export const accountSections = ['profile', 'security', 'sessions'] as const;
export type AccountSection = (typeof accountSections)[number];

export function AccountView({ section }: { section: AccountSection }) {
  const { state, dispatch } = usePreview();
  const router = useRouter();
  const person = state.identities.find((i) => i.id === state.identityId);
  function signOut() {
    dispatch({ type: 'sign-out' });
    router.push('/sign-in');
  }
  if (!person)
    return (
      <EmptyState
        title="Log in to continue"
        description="Log in to manage your account."
        action={
          <Link className={buttonClass()} href="/sign-in">
            Log in
          </Link>
        }
      />
    );
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Account settings</h1>
          <p className="lead">Your account details.</p>
        </div>
        <Button variant="secondary" onClick={signOut}>
          <LogOut size={16} /> Log out
        </Button>
      </div>
      {section === 'profile' ? (
        <Card className="settings-card">
          <div className="detail-workspace-heading">
            <span className="intro-icon">
              <UserRound size={26} />
            </span>
            <div>
              <h2>{person.displayName}</h2>
              <p className="lead">{person.email}</p>
            </div>
          </div>
          <p className="muted-copy">
            Preview account. Profile editing and account security will be available when account
            services are connected.
          </p>
        </Card>
      ) : (
        <Card className="settings-card">
          <h2>{section === 'security' ? 'Security' : 'Sessions'}</h2>
          <p className="lead">
            These settings will be available when account services are connected.
          </p>
          <Link className={buttonClass('secondary')} href="/account/profile">
            Back to account
          </Link>
        </Card>
      )}
    </div>
  );
}
