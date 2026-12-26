'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Menu, X, ChevronRight, UserRound } from 'lucide-react';
import { brand } from '@neumae/brand';
import { BrandLockup } from './brand-lockup';
import { ThemeControl } from './theme-control';
import { WorkspaceSwitcher, usePreview, useConnectedAccount } from '../modules/tenancy';
export type NavigationItem = { href: string; label: string; Icon: typeof Box };
export function WorkspaceFrame({
  children,
  groups,
  currentLabel,
}: {
  children: ReactNode;
  groups: readonly { label: string; items: NavigationItem[] }[];
  currentLabel: string;
}) {
  const pathname = usePathname();
  const { state } = usePreview();
  const connected = useConnectedAccount();
  const person = connected?.enabled
    ? connected.state.account?.identity
    : state.identities.find((i) => i.id === state.identityId);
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
  function renderNav(list: NavigationItem[]) {
    return list.map(({ href, label, Icon }) => {
      const active =
        pathname === href ||
        (pathname === '/labs' &&
          href === '/labs/contributors' &&
          !groups.flatMap((group) => group.items).some((item) => item.href === '/labs')) ||
        (href !== '/workspaces' &&
          pathname.startsWith(href + '/') &&
          !groups
            .flatMap((group) => group.items)
            .some((item) => item.href !== href && item.href === pathname));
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
        {connected?.enabled ? (
          <Link className="nav-link" href="/workspaces" onClick={closeMenu}>
            Switch workspace
          </Link>
        ) : (
          <WorkspaceSwitcher onNavigate={closeMenu} />
        )}
        <nav className="sidebar-nav expanded-nav" aria-label="Main navigation">
          {groups.map((group) => (
            <div key={group.label} className="workspace-nav-group">
              <p className="nav-section-label">{group.label}</p>
              {renderNav(group.items)}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom account-footer">
          <div className="preview-avatar">
            <UserRound size={17} />
          </div>
          <div>
            <strong>
              {(person && ('displayName' in person ? person.displayName : person.display_name)) ??
                'Guest'}
            </strong>
            <small>
              {connected?.enabled ? 'Connected account' : 'Preview · v' + brand.previewVersion}
            </small>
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
