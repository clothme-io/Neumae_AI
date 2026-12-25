'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Box,
  PanelsTopLeft,
  Menu,
  X,
  ChevronRight,
  Layers,
  Settings,
  MessageCircle,
  FlaskConical,
  Cloud,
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
  Brain,
  GitPullRequest,
  PackageCheck,
} from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { ThemeControl } from './theme-control';
import { BrandLockup } from './brand-lockup';
import { usePreview, WorkspaceSwitcher, resolveScope, activeExperience } from '@/modules/tenancy';
import { useContributor, useReleaseCandidates } from '@/modules/labs/client';
import type { Product } from '@neumae/contracts';
type NavigationItem = { href: string; label: string; Icon: typeof Box };
const products: readonly Product[] = ['personal', 'labs', 'cloud', 'enterprise', 'developer'];
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  function closeMenu() {
    if (menuOpen) restoreFocus.current = true;
    setMenuOpen(false);
  }
  useEffect(() => {
    if (menuOpen) menuClose.current?.focus();
    else if (restoreFocus.current) {
      restoreFocus.current = false;
      menuTrigger.current?.focus();
    }
  }, [menuOpen]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    function resetOnDesktop() {
      if (!media.matches) setMenuOpen(false);
    }
    media.addEventListener('change', resetOnDesktop);
    return () => media.removeEventListener('change', resetOnDesktop);
  }, []);
  const { state } = usePreview();
  const { reviewer, profile, applicant } = useContributor();
  const { role: releaseRole } = useReleaseCandidates();
  const selected = resolveScope(state, state.active);
  const admittedHome = !!profile && activeExperience(state) !== 'academic';
  const person = state.identities.find((i) => i.id === state.identityId);
  const routeProduct = products.find(
    (p) => pathname === '/' + p || pathname.startsWith('/' + p + '/'),
  );
  const product = routeProduct ?? selected?.workspace.product ?? 'labs';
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
                            : routeProduct
                              ? productName(routeProduct)
                              : pathname.startsWith('/workspaces/')
                                ? 'Workspace details'
                                : 'Workspaces';
  const workspacePath = selected ? '/workspaces/' + selected.workspace.id : '';
  const personal: NavigationItem[] = [
    { href: '/personal', label: 'Chat', Icon: MessageCircle },
    ...(activeExperience(state) === 'family'
      ? [{ href: '/personal#family', label: 'Family profiles', Icon: UsersRound }]
      : []),
  ];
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
  const cloud: NavigationItem[] = [
    { href: '/cloud', label: 'Projects', Icon: Cloud },
    ...(workspacePath &&
    selected?.workspace.product === 'cloud' &&
    selected.tenant.kind === 'organization'
      ? [{ href: workspacePath + '/members', label: 'Team', Icon: UsersRound }]
      : []),
  ];
  const enterprise: NavigationItem[] = [
    { href: '/enterprise', label: 'Living Models', Icon: Brain },
    ...(workspacePath && selected?.workspace.product === 'enterprise'
      ? [
          { href: workspacePath + '/members', label: 'Team and access', Icon: UsersRound },
          { href: workspacePath + '/permissions', label: 'Governance', Icon: ShieldCheck },
        ]
      : []),
  ];
  const nav =
    product === 'personal'
      ? personal
      : product === 'labs'
        ? labs
        : product === 'enterprise'
          ? enterprise
          : cloud;
  const account: NavigationItem[] = person
    ? [
        { href: '/workspaces', label: 'All workspaces', Icon: Layers },
        ...(workspacePath ? [{ href: workspacePath, label: 'Current workspace', Icon: Box }] : []),
        { href: '/onboarding', label: 'Add experience', Icon: Plus },
        { href: '/account/profile', label: 'Account settings', Icon: Settings },
      ]
    : [{ href: '/sign-in', label: 'Log in', Icon: UserRound }];
  function renderNav(list: NavigationItem[]) {
    return list.map(({ href, label, Icon }) => {
      const active =
        pathname === href ||
        (admittedHome && pathname === '/labs' && href === '/labs/contributors') ||
        (href !== '/workspaces' &&
          (href === '/labs/models' ||
            href === '/labs/research' ||
            href === '/labs/datasets' ||
            href === '/labs/proposals' ||
            href === '/labs/releases') &&
          pathname.startsWith(href + '/') &&
          ![...nav, ...contributor].some((item) => item.href !== href && item.href === pathname));
      return (
        <Link
          className={`nav-link ${active ? 'nav-active' : ''}`}
          href={href}
          aria-current={active ? 'page' : undefined}
          key={href}
          onClick={closeMenu}
        >
          <Icon size={18} strokeWidth={1.7} />
          {label}
        </Link>
      );
    });
  }
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content" tabIndex={menuOpen ? -1 : undefined}>
        Skip to content
      </a>
      <aside
        className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}
        aria-label="Workspace navigation"
        role={menuOpen ? 'dialog' : undefined}
        aria-modal={menuOpen || undefined}
        onKeyDown={(event) => {
          // Nested portalled dialogs manage their own keyboard interactions.
          if (!menuOpen || !event.currentTarget.contains(event.target as Node)) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            closeMenu();
          } else if (event.key === 'Tab') {
            const focusable = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
              ),
            ).filter((element) => element.getClientRects().length > 0);
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="sidebar-heading">
          <BrandLockup onClick={closeMenu} />
          {menuOpen && (
            <button
              ref={menuClose}
              type="button"
              className="mobile-menu ui-button ui-button--ghost"
              aria-label="Close menu"
              onClick={closeMenu}
            >
              <X size={20} />
            </button>
          )}
        </div>
        <WorkspaceSwitcher onNavigate={closeMenu} />
        <nav className="sidebar-nav expanded-nav" aria-label="Main navigation">
          <p>{productName(product)}</p>
          {renderNav(nav)}
          {product === 'labs' && (activeExperience(state) !== 'academic' || !!profile) && (
            <>
              <p className="nav-section-label">Community</p>
              {renderNav(contributor)}
            </>
          )}
          {pathname.startsWith('/components') &&
            renderNav([{ href: '/components', label: 'Design system', Icon: PanelsTopLeft }])}
          <p className="nav-section-label">Account</p>
          {renderNav(account)}
        </nav>
        <div className="sidebar-bottom account-footer">
          <div className="preview-avatar">
            <UserRound size={17} />
          </div>
          <div>
            <strong>{person?.displayName ?? 'Guest'}</strong>
            <small>Preview · v{brand.previewVersion}</small>
          </div>
        </div>
      </aside>
      <div className="workspace-body" inert={menuOpen || undefined}>
        <header className="topbar">
          <div className="breadcrumb">
            <button
              ref={menuTrigger}
              className="mobile-menu ui-button ui-button--ghost"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span>{brand.name}</span>
            <ChevronRight size={13} />
            <span>{currentLabel}</span>
          </div>
          <ThemeControl />
        </header>
        <main id="main-content" className="content">
          {children}
        </main>
      </div>
      {menuOpen && (
        <button className="mobile-overlay" aria-hidden="true" tabIndex={-1} onClick={closeMenu} />
      )}
    </div>
  );
}
