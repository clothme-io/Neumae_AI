'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { usePreview } from '@neumae/account/tenancy';
import { guestWorkspaceDestination, signInHref } from '@neumae/account/identity';
import { FocusedShell } from '@neumae/account/chrome';
import { WorkspaceShell } from './workspace-shell';

export function WorkspaceEntry({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { state } = usePreview();
  const destination = state.identityId
    ? undefined
    : path.startsWith('/cloud/')
      ? '/cloud'
      : guestWorkspaceDestination(path);
  const login = destination ? signInHref(destination) : undefined;

  useEffect(() => {
    if (login) router.replace(login);
  }, [login, router]);

  // Do not mount the private workspace or its navigation while redirecting.
  if (login)
    return (
      <FocusedShell>
        <p role="status" className="muted-copy">
          Opening sign-in…
        </p>
      </FocusedShell>
    );
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
