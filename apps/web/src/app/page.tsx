import Link from 'next/link';
import Image from 'next/image';
import { MessageCircle, FlaskConical, Cloud, Building2 } from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { BrandLockup } from '@/components/brand-lockup';
import { ThemeControl } from '@/components/theme-control';
import { LandingActions } from '@/components/landing-actions';

const products = [
  {
    name: 'personal',
    icon: MessageCircle,
    description: 'Your personal intelligence for everyday life, work and learning.',
  },
  {
    name: 'labs',
    icon: FlaskConical,
    description: 'Advance intelligence through research, engineering and data.',
  },
  {
    name: 'cloud',
    icon: Cloud,
    description: 'Build and deploy applications, services and AI infrastructure.',
  },
  {
    name: 'enterprise',
    icon: Building2,
    description: 'Develop private, institution-owned intelligence.',
  },
] as const;

export default function Home() {
  return (
    <div className="landing-page">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="landing-header">
        <BrandLockup />
        <nav className="landing-links" aria-label="Public navigation">
          <a href="#products">Products</a>
          <Link href="/labs/models">Models</Link>
          <Link href="/contribute">Contribute</Link>
        </nav>
        <div className="landing-header-actions">
          <ThemeControl />
          <LandingActions />
        </div>
      </header>
      <main id="main-content">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <h1>Intelligence built by the world, for the world.</h1>
            <p>
              One intelligence ecosystem for people, builders, researchers and institutions. Start
              with what matters to you.
            </p>
            <LandingActions hero />
            <p className="landing-preview-note">
              Development preview · Explore with fictional accounts and data.
            </p>
          </div>
          <div className="landing-hero-visual" aria-hidden="true">
            <div className="landing-visual-orbit">
              <div className="landing-visual-symbol">
                <Image
                  src={brand.assets.symbol}
                  width={120}
                  height={120}
                  className="brand-symbol landing-symbol-mark"
                  alt=""
                />
              </div>
              <span className="landing-orbit-item orbit-personal">
                <MessageCircle size={24} />
              </span>
              <span className="landing-orbit-item orbit-labs">
                <FlaskConical size={24} />
              </span>
              <span className="landing-orbit-item orbit-cloud">
                <Cloud size={24} />
              </span>
              <span className="landing-orbit-item orbit-enterprise">
                <Building2 size={24} />
              </span>
            </div>
          </div>
        </section>
        <section id="products" className="landing-products">
          <h2>One account. Four ways to begin.</h2>
          <div className="landing-product-grid">
            {products.map(({ name, icon: Icon, description }) => (
              <article className="landing-product" key={name}>
                <Icon size={25} strokeWidth={1.6} />
                <h3>{productName(name)}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <span>{brand.name}</span>
        <Link href="/contribute">Become a contributor</Link>
        <Link href="/labs/models">Explore model registry</Link>
      </footer>
    </div>
  );
}
