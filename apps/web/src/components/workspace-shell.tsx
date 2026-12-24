'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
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
  Building2,
  Code2,
  UserRound,
  Play,
  ClipboardList,
  UsersRound,
  ShieldCheck,
  UserRoundCheck,
  FolderKanban,
  Database,
} from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { ThemeControl } from './theme-control';
import { BrandLockup } from './brand-lockup';
import { usePreview, WorkspaceSwitcher, resolveScope } from '@/modules/tenancy';
import { useContributor } from '@/modules/labs/client';
const products = [
  { product: 'personal', Icon: MessageCircle },
  { product: 'labs', Icon: FlaskConical },
  { product: 'cloud', Icon: Cloud },
  { product: 'enterprise', Icon: Building2 },
  { product: 'developer', Icon: Code2 },
] as const;
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { state } = usePreview();
  const { reviewer, profile } = useContributor();
  const selected = resolveScope(state, state.active);
  const person = state.identities.find((i) => i.id === state.identityId);
  const currentProduct = products.find((p) => pathname === '/' + p.product);
  const currentLabel = pathname.startsWith('/components')
    ? 'Design system'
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
                      : currentProduct
                        ? productName(currentProduct.product)
                        : pathname.startsWith('/workspaces/')
                          ? 'Workspace details'
                          : 'Workspaces';
  const currentNav = [
    { href: '/workspaces', label: 'All workspaces', Icon: Layers },
    ...(selected
      ? [{ href: '/workspaces/' + selected.workspace.id, label: 'Current workspace', Icon: Box }]
      : []),
  ];
  const publicNav = [
    { href: '/labs/models', label: 'Model registry', Icon: Box },
    { href: '/labs/playground', label: 'Model playground', Icon: Play },
    { href: '/components', label: 'Design system', Icon: PanelsTopLeft },
  ];
  const contributorNav = [
    { href: '/labs/research', label: 'Research projects', Icon: FolderKanban },
    { href: '/labs/datasets', label: 'Datasets', Icon: Database },
    { href: '/contribute', label: 'Contribute', Icon: UsersRound },
    { href: '/labs/contributors/application', label: 'My application', Icon: ClipboardList },
    { href: '/labs/contributors', label: 'Contributor dashboard', Icon: FlaskConical },
    ...(profile
      ? [{ href: '/labs/contributors/profile', label: 'Contributor profile', Icon: UserRoundCheck }]
      : []),
    ...(reviewer
      ? [{ href: '/labs/review/contributors', label: 'Contributor review', Icon: ShieldCheck }]
      : []),
  ];
  const productNav = products.map(({ product, Icon }) => ({
    href: '/' + product,
    label: brand.products[product],
    Icon,
  }));
  function renderNav(list: typeof currentNav) {
    return list.map(({ href, label, Icon }) => {
      const active =
        pathname === href ||
        (href !== '/workspaces' &&
          (href.startsWith('/workspaces/') ||
            href === '/labs/models' ||
            href === '/labs/research' ||
            href === '/labs/datasets') &&
          pathname.startsWith(href + '/'));
      return (
        <Link
          className={`nav-link ${active ? 'nav-active' : ''}`}
          href={href}
          aria-current={active ? 'page' : undefined}
          key={href}
          onClick={() => setMenuOpen(false)}
        >
          <Icon size={18} strokeWidth={1.7} />
          {label}
        </Link>
      );
    });
  }
  return (
    <div className="workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside
        className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}
        aria-label="Workspace navigation"
      >
        <BrandLockup onClick={() => setMenuOpen(false)} />
        <WorkspaceSwitcher onNavigate={() => setMenuOpen(false)} />
        <nav className="sidebar-nav expanded-nav" aria-label="Main navigation">
          <p>Workspace</p>
          {renderNav(currentNav)}
          <p className="nav-section-label">Products</p>
          {renderNav(productNav)}
          <p className="nav-section-label">Public & development</p>
          {renderNav(publicNav)}
          <p className="nav-section-label">Labs community</p>
          {renderNav(contributorNav)}
          <p className="nav-section-label">Account</p>
          {renderNav([
            {
              href: person ? '/account/profile' : '/sign-in',
              label: person ? 'Account settings' : 'Sign in',
              Icon: Settings,
            },
          ])}
        </nav>
        <div className="sidebar-bottom account-footer">
          <div className="preview-avatar">
            <UserRound size={17} />
          </div>
          <div>
            <strong>{person?.displayName ?? 'Guest preview'}</strong>
            <small>UI only · v{brand.previewVersion}</small>
          </div>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu ui-button ui-button--ghost"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(!menuOpen)}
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
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
    </div>
  );
}
