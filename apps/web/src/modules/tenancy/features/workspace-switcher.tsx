'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ChevronsUpDown,
  UserRound,
  Building2,
  FlaskConical,
  Check,
  Plus,
  LogIn,
} from 'lucide-react';
import { productName } from '@neumae/brand';
import { productHome } from '../domain/experience';
import { Button, Dialog, DialogContent, DialogTrigger, Alert, buttonClass } from '@neumae/ui';
import { usePreview } from './preview-context';
import { accessibleWorkspaces, makeScope, roleLabels, resolveScope } from '../domain/workspace';
export function WorkspaceSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const { state, dispatch } = usePreview();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const current = resolveScope(state, state.active);
  if (!state.identityId)
    return (
      <Link
        className={buttonClass('secondary', 'md', 'workspace-picker signed-out-picker')}
        href="/sign-in"
      >
        <LogIn size={17} /> Start demo session
      </Link>
    );
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setError('');
      }}
    >
      <DialogTrigger asChild>
        <button className="workspace-picker workspace-picker-action">
          <span className="sr-only">Switch workspace </span>
          <span className="workspace-icon">
            {current?.tenant.kind === 'personal' ? (
              <UserRound size={19} />
            ) : (
              <Building2 size={19} />
            )}
          </span>
          <span className="picker-copy">
            <strong>{current?.workspace.name ?? 'Select workspace'}</strong>
            <small>
              {current
                ? productName(current.workspace.product) +
                  ' · ' +
                  roleLabels[current.membership.role]
                : 'No workspace selected'}
            </small>
          </span>
          <ChevronsUpDown size={15} />
        </button>
      </DialogTrigger>
      <DialogContent
        title="Switch workspace"
        description="Choose an independent workspace available to this demo identity."
      >
        <div className="switcher-list">
          {accessibleWorkspaces(state).map(({ workspace, tenant, membership }) => {
            const Icon =
              tenant.kind === 'personal'
                ? UserRound
                : tenant.kind === 'community'
                  ? FlaskConical
                  : Building2;
            return (
              <Button
                className="switcher-option"
                variant="ghost"
                key={workspace.id}
                onClick={() => {
                  const result = dispatch({
                    type: 'switch',
                    scope: makeScope(state.identityId!, tenant.id, workspace.id),
                  });
                  if (!result.ok) {
                    setError(result.error);
                    return;
                  }
                  setOpen(false);
                  onNavigate?.();
                  router.push(productHome(workspace.product));
                }}
              >
                <span className="workspace-icon">
                  <Icon size={18} />
                </span>
                <span className="picker-copy">
                  <strong>{workspace.name}</strong>
                  <small>
                    {productName(workspace.product)} · {roleLabels[membership.role]}
                  </small>
                </span>
                {state.active?.workspaceId === workspace.id && <Check size={17} />}
              </Button>
            );
          })}
        </div>
        <Link
          className={buttonClass('secondary')}
          href="/labs"
          onClick={() => {
            setOpen(false);
            onNavigate?.();
          }}
        >
          Explore Labs
        </Link>
        {error && <Alert tone="danger" title={error} announce />}
        <Link
          className={buttonClass('secondary')}
          href="/workspaces"
          onClick={() => {
            setOpen(false);
            onNavigate?.();
          }}
        >
          Manage workspaces
        </Link>
        <Link
          className={buttonClass('ghost')}
          href="/onboarding"
          onClick={() => {
            setOpen(false);
            onNavigate?.();
          }}
        >
          <Plus size={16} /> Add an experience
        </Link>
      </DialogContent>
    </Dialog>
  );
}
