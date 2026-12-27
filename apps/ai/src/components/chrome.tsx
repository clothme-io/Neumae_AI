import { brand, siteOrigin } from '@neumae/brand';
import { ThemeControl } from '@neumae/account/chrome';
import { buttonClass } from '@neumae/ui';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

// AI's approved capitalized lockup is intentionally independent of the Foundation and Cloud assets.
export function AiWordmark() {
  return (
    <Link className="ai-wordmark" href="/" aria-label={`${brand.name} AI home`}>
      <span>{brand.name} </span>
      <span className="ai-wordmark-separator" aria-hidden="true" />
      <span className="ai-wordmark-product">AI</span>
    </Link>
  );
}

export const ecosystem = {
  foundation: siteOrigin('foundation') ?? 'https://neumae.org',
  cloud: siteOrigin('cloud') ?? 'https://neumae.com',
};

export function PublicHeader() {
  return (
    <header className="ai-public-header">
      <a className="ai-skip-link" href="#main">
        Skip to content
      </a>
      <div className="ai-public-nav">
        <AiWordmark />
        <nav aria-label="Public navigation">
          <Link href="/models">Models</Link>
          <Link href="/#development">Development</Link>
          <Link href="/contribute">Contribute</Link>
          <Link href="/shared-success">Shared Success</Link>
          <Link href="/docs">Documentation</Link>
        </nav>
        <div className="ai-header-actions">
          <ThemeControl />
          <Link href="/login" className={buttonClass('primary', 'sm')}>
            Log in
          </Link>
        </div>
      </div>
    </header>
  );
}
export function PublicFooter() {
  return (
    <footer className="ai-public-footer">
      <div>
        <AiWordmark />
        <p>Intelligence built by the world, for the world.</p>
      </div>
      <div className="ai-footer-links">
        <a href={ecosystem.foundation}>
          Neumae Foundation <ArrowUpRight size={14} aria-hidden />
        </a>
        <a href={ecosystem.cloud}>
          Neumae Cloud <ArrowUpRight size={14} aria-hidden />
        </a>
        <Link href="/shared-success">Shared Success</Link>
        <Link href="/docs">Documentation</Link>
        <Link href="/login">Contributor login</Link>
      </div>
    </footer>
  );
}
