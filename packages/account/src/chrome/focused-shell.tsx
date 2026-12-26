import { BrandLockup } from './brand-lockup';
import { ThemeControl } from './theme-control';
import { brand } from '@neumae/brand';
export function FocusedShell({
  children,
  connected = false,
}: {
  children: React.ReactNode;
  connected?: boolean;
}) {
  return (
    <div className="focused-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="focused-header">
        <BrandLockup />
        <ThemeControl />
      </header>
      <main id="main-content" className="focused-main">
        {children}
      </main>
      <footer className="focused-footer">
        {brand.name}
        {connected ? '' : ' · Development preview · Synthetic data only'}
      </footer>
    </div>
  );
}
