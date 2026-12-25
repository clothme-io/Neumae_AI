import Link from 'next/link';
import { Globe2, Scale, GitBranch } from 'lucide-react';
import { brand } from '@neumae/brand';
import { buttonClass } from '@neumae/ui';
import { flagship, type PublicSection } from '../domain/project';
import { PublicShell, PublicTabs, Phase, ProjectSymbol, Ecosystem } from './shared';
import { ContributionAction } from './actions';
import { PublicSectionContent } from './section-content';
import { SectionSidebar } from './section-sidebar';

export function FrontierProject({ section = 'overview' }: { section?: PublicSection }) {
  return (
    <PublicShell>
      <div className="community-crumbs">
        <Link href="/">Project</Link>
        <span>/</span>
        <Link href="/project">Models</Link>
        <span>/</span>
        <strong>{flagship.name}</strong>
      </div>
      <header className="community-hub-header">
        <div className="community-hub-identity">
          <ProjectSymbol />
          <div>
            <p className="community-initiative">{brand.community.initiative}</p>
            <div className="community-hub-title">
              <h1>{flagship.name}</h1>
              <Phase />
            </div>
            <p>
              {flagship.description} Follow the research, shape its development and contribute to
              the work.
            </p>
            <div className="community-model-meta">
              <span>
                <Globe2 size={16} aria-hidden="true" />
                Public project
              </span>
              <span>
                <Scale size={16} aria-hidden="true" />
                {flagship.licensing}
              </span>
              <span>
                <GitBranch size={16} aria-hidden="true" />
                Founding roadmap
              </span>
            </div>
          </div>
        </div>
        <div className="community-hub-actions">
          <Link className={buttonClass('secondary')} href="/project/activity">
            Follow progress
          </Link>
          <ContributionAction label="Contribute" />
        </div>
      </header>
      <p className="community-disclaimer">
        Development preview · No public release, live inference or published contributor records.
      </p>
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
