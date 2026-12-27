'use client';
import { usePathname } from 'next/navigation';
import {
  Box,
  Cloud,
  Server,
  FolderKanban,
  MessageCircle,
  Brain,
  UsersRound,
  Layers,
  Plus,
  Settings,
  UserRound,
  LayoutTemplate,
  ShieldCheck,
  Activity,
  Calculator,
  Receipt,
  Store,
  ListChecks,
} from 'lucide-react';
import { productName } from '@neumae/brand';
import { WorkspaceFrame, type NavigationItem } from '@neumae/account/chrome';
import { usePreview, resolveScope, activeExperience } from '@neumae/account/tenancy';

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  const product = pathname.startsWith('/personal')
    ? 'personal'
    : pathname.startsWith('/enterprise')
      ? 'enterprise'
      : pathname.startsWith('/cloud') || pathname.startsWith('/templates')
        ? 'cloud'
        : selected?.workspace.product === 'personal'
          ? 'personal'
          : selected?.workspace.product === 'enterprise'
            ? 'enterprise'
            : 'cloud';
  const workspacePath = selected ? '/workspaces/' + selected.workspace.id : '';
  const items: NavigationItem[] =
    product === 'personal'
      ? [
          { href: '/personal', label: 'Chat', Icon: MessageCircle },
          ...(activeExperience(state) === 'family'
            ? [{ href: '/personal#family', label: 'Family profiles', Icon: UsersRound }]
            : []),
        ]
      : product === 'enterprise'
        ? [
            { href: '/enterprise', label: 'Living Models', Icon: Brain },
            ...(workspacePath && selected?.workspace.product === 'enterprise'
              ? [
                  { href: workspacePath + '/members', label: 'Team and access', Icon: UsersRound },
                  { href: workspacePath + '/permissions', label: 'Governance', Icon: ShieldCheck },
                ]
              : []),
          ]
        : [
            { href: '/cloud', label: 'Home', Icon: Cloud },
            { href: '/cloud/projects', label: 'Projects', Icon: FolderKanban },
            { href: '/cloud/infrastructure', label: 'Infrastructure', Icon: Server },
            { href: '/cloud/ai', label: 'AI workspace', Icon: Brain },
            { href: '/cloud/deployments', label: 'Deployments', Icon: ListChecks },
            { href: '/cloud/observability', label: 'Observability', Icon: Activity },
            { href: '/cloud/pricing', label: 'Pricing', Icon: Calculator },
            { href: '/cloud/billing', label: 'Usage & billing', Icon: Receipt },
            { href: '/cloud/marketplace', label: 'Marketplace', Icon: Store },
            { href: '/cloud/templates', label: 'Templates', Icon: LayoutTemplate },
            ...(workspacePath && selected?.tenant.kind === 'organization'
              ? [{ href: workspacePath + '/members', label: 'Team', Icon: UsersRound }]
              : []),
          ];
  const account: NavigationItem[] = state.identityId
    ? [
        { href: '/workspaces', label: 'All workspaces', Icon: Layers },
        ...(workspacePath ? [{ href: workspacePath, label: 'Current workspace', Icon: Box }] : []),
        { href: '/onboarding', label: 'Add experience', Icon: Plus },
        { href: '/account/profile', label: 'Account settings', Icon: Settings },
      ]
    : [{ href: '/sign-in', label: 'Log in', Icon: UserRound }];
  return (
    <WorkspaceFrame
      currentLabel={
        pathname.startsWith('/account')
          ? 'Account settings'
          : pathname.startsWith('/workspaces')
            ? 'Workspaces'
            : productName(product)
      }
      groups={[
        { label: productName(product), items },
        { label: 'Account', items: account },
      ]}
    >
      {children}
    </WorkspaceFrame>
  );
}
