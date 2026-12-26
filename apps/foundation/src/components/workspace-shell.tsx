'use client';
import { usePathname } from 'next/navigation';
import {
  Box,
  PanelsTopLeft,
  Layers,
  Settings,
  FlaskConical,
  UserRound,
  Play,
  ClipboardList,
  UsersRound,
  ShieldCheck,
  UserRoundCheck,
  FolderKanban,
  Database,
  Target,
  Home,
  Plus,
  GitPullRequest,
  PackageCheck,
} from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { WorkspaceFrame, type NavigationItem } from '@neumae/account/chrome';
import { usePreview, resolveScope, activeExperience } from '@neumae/account/tenancy';
import { useContributor, useReleaseCandidates } from '@/modules/labs/client';
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state } = usePreview();
  const { reviewer, profile, applicant } = useContributor();
  const { role: releaseRole } = useReleaseCandidates();
  const selected = resolveScope(state, state.active);
  const admittedHome = !!profile && activeExperience(state) !== 'academic';
  const person = state.identities.find((i) => i.id === state.identityId);
  const currentLabel = pathname.startsWith('/components')
    ? 'Design system'
    : pathname.startsWith('/labs/releases')
      ? 'Release management'
      : pathname.startsWith('/labs/proposals')
        ? 'Improvement proposals'
        : pathname.startsWith('/labs/datasets')
          ? 'Datasets'
          : pathname.startsWith('/labs/research')
            ? 'Research projects'
            : pathname.startsWith('/labs/review')
              ? 'Contributor review'
              : pathname.startsWith('/labs/contributors/application')
                ? 'My application'
                : pathname.startsWith('/labs/contributors/profile')
                  ? 'Contributor profile'
                  : pathname.startsWith('/labs/contributors')
                    ? 'Contributor dashboard'
                    : pathname.startsWith('/labs/playground')
                      ? 'Model playground'
                      : pathname.startsWith('/labs/models')
                        ? 'Model registry'
                        : pathname.startsWith('/account')
                          ? 'Account settings'
                          : pathname === '/labs'
                            ? admittedHome
                              ? 'Contributor dashboard'
                              : brand.products.labs
                            : pathname.startsWith('/workspaces/')
                              ? 'Workspace details'
                              : 'Workspaces';
  const workspacePath = selected ? '/workspaces/' + selected.workspace.id : '';
  const labs: NavigationItem[] = [
    ...(person
      ? [
          admittedHome
            ? { href: '/labs/contributors', label: 'Contributor dashboard', Icon: Home }
            : { href: '/labs', label: 'Overview', Icon: Home },
        ]
      : []),
    { href: '/labs/models', label: 'Model registry', Icon: Box },
    { href: '/labs/playground', label: 'Model playground', Icon: Play },
    { href: '/labs/research', label: 'Research projects', Icon: FolderKanban },
    { href: '/labs/datasets', label: 'Datasets', Icon: Database },
    { href: '/labs/proposals', label: 'Improvement proposals', Icon: GitPullRequest },
    ...(releaseRole
      ? [{ href: '/labs/releases', label: 'Release management', Icon: PackageCheck }]
      : []),
  ];
  const contributor: NavigationItem[] = person
    ? [
        ...(!admittedHome
          ? [{ href: '/labs/contributors', label: 'Contributor dashboard', Icon: FlaskConical }]
          : []),
        ...(applicant || !profile
          ? [
              {
                href: '/labs/contributors/application',
                label: 'My application',
                Icon: ClipboardList,
              },
            ]
          : []),
        ...(profile
          ? [
              ...(profile.disciplines.includes('data-contributor')
                ? [
                    {
                      href: '/labs/datasets/opportunities',
                      label: 'Data opportunities',
                      Icon: Target,
                    },
                    {
                      href: '/labs/datasets/contributions',
                      label: 'My data contributions',
                      Icon: ClipboardList,
                    },
                    {
                      href: '/labs/research/mine',
                      label: 'My research projects',
                      Icon: FolderKanban,
                    },
                  ]
                : [
                    {
                      href: '/labs/research/mine',
                      label: 'My research projects',
                      Icon: FolderKanban,
                    },
                    {
                      href: '/labs/datasets/contributions',
                      label: 'My data contributions',
                      Icon: ClipboardList,
                    },
                  ]),
              {
                href: '/labs/contributors/profile',
                label: 'Contributor profile',
                Icon: UserRoundCheck,
              },
            ]
          : []),
        ...(reviewer
          ? [{ href: '/labs/review/contributors', label: 'Contributor review', Icon: ShieldCheck }]
          : []),
      ]
    : [{ href: '/contribute', label: 'Contribute', Icon: UsersRound }];
  const account: NavigationItem[] = person
    ? [
        { href: '/workspaces', label: 'All workspaces', Icon: Layers },
        ...(workspacePath ? [{ href: workspacePath, label: 'Current workspace', Icon: Box }] : []),
        { href: '/onboarding', label: 'Add experience', Icon: Plus },
        { href: '/account/profile', label: 'Account settings', Icon: Settings },
      ]
    : [{ href: '/sign-in', label: 'Log in', Icon: UserRound }];
  return (
    <WorkspaceFrame
      currentLabel={currentLabel}
      groups={[
        { label: productName('labs'), items: labs },
        ...(activeExperience(state) !== 'academic' || !!profile
          ? [{ label: 'Community', items: contributor }]
          : []),
        ...(pathname.startsWith('/components')
          ? [
              {
                label: 'Design system',
                items: [{ href: '/components', label: 'Design system', Icon: PanelsTopLeft }],
              },
            ]
          : []),
        { label: 'Account', items: account },
      ]}
    >
      {children}
    </WorkspaceFrame>
  );
}
