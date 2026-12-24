'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserRound, ShieldCheck, LogOut, Monitor } from 'lucide-react';
import { Alert, Button, Card, Badge, EmptyState, buttonClass } from '@neumae/ui';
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
        title="No demo session"
        description="Choose a fictional identity first."
        action={
          <Link className={buttonClass()} href="/sign-in">
            Sign in
          </Link>
        }
      />
    );
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Account settings</h1>
          <p className="lead">
            Manage your individual identity independently of your workspace memberships.
          </p>
        </div>
        <Button variant="secondary" onClick={signOut}>
          <LogOut size={16} /> Sign out
        </Button>
      </div>
      <nav className="workspace-tabs" aria-label="Account settings">
        {accountSections.map((s) => (
          <Link
            className={'workspace-tab ' + (s === section ? 'active' : '')}
            key={s}
            href={'/account/' + s}
            aria-current={s === section ? 'page' : undefined}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </Link>
        ))}
      </nav>
      {section === 'profile' && (
        <Card className="settings-card">
          <div className="detail-workspace-heading">
            <span className="intro-icon">
              <UserRound size={26} />
            </span>
            <div>
              <h2>{person.displayName}</h2>
              <p className="lead">{person.email}</p>
            </div>
            <Badge>Fictional identity</Badge>
          </div>
          <p className="lead">
            This fixed identity is used only for demonstrations. Switch identities to test tenant
            isolation in the interface.
          </p>
          <Link className={buttonClass('secondary')} href="/sign-in">
            Switch demo identity
          </Link>
        </Card>
      )}
      {section === 'security' && (
        <Card className="settings-card">
          <h2>Security methods</h2>
          <Alert
            title="Authentication providers are not connected"
            icon={<ShieldCheck size={18} />}
          >
            These configuration previews do not change any account security settings.
          </Alert>
          {[
            { title: 'Password reset', url: '/forgot-password' },
            { title: 'Two-step verification', url: '/two-factor' },
            { title: 'Passkeys', url: '/passkey' },
            { title: 'Account recovery', url: '/recover' },
            { title: 'Enterprise single sign-on', url: '/sso' },
          ].map((s) => (
            <div className="account-method" key={s.url}>
              <span>{s.title}</span>
              <Link className={buttonClass('secondary', 'sm')} href={s.url}>
                Preview
              </Link>
            </div>
          ))}
        </Card>
      )}
      {section === 'sessions' && (
        <Card className="settings-card">
          <h2>Preview sessions</h2>
          <div className="account-method">
            <Monitor size={20} />
            <div>
              <strong>Current browser preview</strong>
              <p className="muted-copy">In-memory fictional identity</p>
            </div>
            <Badge tone="success">Current</Badge>
          </div>
          <p className="lead">
            No real session tokens are issued. Signing out clears all local preview changes.
          </p>
          <Button variant="secondary" onClick={signOut}>
            End demo session
          </Button>
        </Card>
      )}
    </div>
  );
}
