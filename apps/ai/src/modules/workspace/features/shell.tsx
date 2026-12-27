'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ThemeControl } from '@neumae/account/chrome';
import { Button, buttonClass } from '@neumae/ui';
import {
  Activity,
  Award,
  BookOpen,
  Box,
  ClipboardCheck,
  Cloud,
  Code2,
  Database,
  FlaskConical,
  GitBranch,
  GitPullRequest,
  House,
  Layers3,
  Menu,
  Server,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AiWordmark, ecosystem } from '@/components/chrome';
import { groups, workspaceHref, type NavigationKey } from '../domain/navigation';
const icons = {
  overview: House,
  models: Box,
  research: Code2,
  weights: Layers3,
  training: Activity,
  experiments: FlaskConical,
  evaluation: ShieldCheck,
  datasets: Database,
  proposals: GitPullRequest,
  review: ClipboardCheck,
  releases: GitBranch,
  compute: Server,
  contributors: Users,
  rewards: Award,
  documentation: BookOpen,
  settings: Settings,
};
export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [menu]);
  const active = (key: NavigationKey) =>
    key === 'overview'
      ? path === '/workspace'
      : path === workspaceHref(key) || path.startsWith(workspaceHref(key) + '/');
  return (
    <div className="ai-workspace">
      <a className="ai-skip-link" href="#main">
        Skip to workspace content
      </a>
      <header className="ai-workspace-header">
        <div className="ai-header-start">
          <Button
            ref={toggle}
            className="ai-mobile-toggle"
            variant="ghost"
            size="icon"
            aria-label={menu ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menu}
            aria-controls="workspace-navigation"
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? <X size={19} /> : <Menu size={19} />}
          </Button>
          <AiWordmark />
          <span className="ai-workspace-divider" />
          <span className="ai-workspace-title">Contributor workspace</span>
        </div>
        <div className="ai-header-actions">
          <a className="ai-cloud-link" aria-label="Neumae Cloud" href={ecosystem.cloud}>
            <Cloud size={17} /> <span>Neumae Cloud</span>
          </a>
          <ThemeControl />
          <Link href="/login" className={buttonClass('secondary', 'sm')}>
            Log in
          </Link>
        </div>
      </header>
      <aside className={`ai-sidebar ${menu ? 'is-open' : ''}`} id="workspace-navigation">
        <div className="ai-workspace-context">
          <Box size={17} />
          <div>
            <strong>Research workspace</strong>
            <span>Development preview</span>
          </div>
        </div>
        <nav aria-label="Workspace navigation">
          {groups.map((group) => (
            <div className="ai-nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.links.map(({ key, label }) => {
                const Icon = icons[key];
                return (
                  <Link
                    key={key}
                    href={workspaceHref(key)}
                    aria-current={active(key) ? 'page' : undefined}
                    onClick={() => setMenu(false)}
                  >
                    <Icon size={17} strokeWidth={1.65} aria-hidden />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="ai-sidebar-bottom">
          <Link href="/" onClick={() => setMenu(false)}>
            Public site
          </Link>
          <a href={ecosystem.foundation}>Foundation</a>
          <a className="ai-mobile-cloud" href={ecosystem.cloud}>
            Neumae Cloud
          </a>
        </div>
      </aside>
      <main id="main" className="ai-workspace-content">
        <div className="ai-preview-note">
          <span className="ai-preview-dot" aria-hidden />
          Development preview · No live research execution, publication or financial operations.
        </div>
        {children}
      </main>
    </div>
  );
}
