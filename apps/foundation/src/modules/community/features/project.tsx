import Link from 'next/link';
import { Scale } from 'lucide-react';
import { brand } from '@neumae/brand';
import { Badge, buttonClass } from '@neumae/ui';
import { flagship, type PublicSection } from '../domain/project';
import { PublicShell, PublicTabs, ProjectSymbol, Ecosystem } from './shared';
import { ContributionAction } from './actions';
import { PublicSectionContent } from './section-content';
import { SectionSidebar } from './section-sidebar';

export function FrontierProject({ section = 'overview' }: { section?: PublicSection }) {
  return (
    <PublicShell>
      <div className="community-crumbs">
        <Link href="/">Project</Link>
        <span>/</span>
        <strong>Models</strong>
      </div>
      <header className="community-hub-header">
        <div className="community-hub-identity">
          <ProjectSymbol />
          <div>
            <p className="community-initiative">{brand.community.initiative}</p>
            <div className="community-hub-title">
              <h1>{flagship.publicTitle}</h1>
              {process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE !== 'connected' && (
                <Badge tone="info">{flagship.developmentStatus}</Badge>
              )}
            </div>
            <p>Follow the research, shape its development and contribute to the work.</p>
            {process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE !== 'connected' && (
              <div className="community-model-meta">
                <span>
                  <Scale size={16} aria-hidden="true" />
                  {flagship.licensing}
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="community-hub-actions">
          <Link className={buttonClass('secondary')} href="/project/activity">
            Follow progress
          </Link>
          <ContributionAction label="Contribute" />
        </div>
      </header>
      {process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE !== 'connected' && (
        <p className="community-disclaimer">
          Development preview · No public release, live inference or published contributor records.
        </p>
      )}
      <PublicTabs section={section} />
      <div className="community-layout community-hub-layout">
        <div className="community-column">
          <PublicSectionContent section={section} />
        </div>
        <SectionSidebar section={section} />
      </div>
      <Ecosystem />
    </PublicShell>
  );
}
