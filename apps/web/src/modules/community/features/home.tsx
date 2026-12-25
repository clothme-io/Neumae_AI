import Link from 'next/link';
import { Globe2, ArrowUpRight } from 'lucide-react';
import { brand } from '@neumae/brand';
import { buttonClass } from '@neumae/ui';
import { PublicShell, PublicTabs, Phase, Ecosystem } from './shared';
import { ContributionAction } from './actions';
import { ModelPanel, OpportunitiesPanel, DecisionsPanel } from './panels';
import { PublicSectionContent } from './section-content';
import { SectionSidebar } from './section-sidebar';
import type { HomeSection } from '../domain/project';

export function CommunityHome({ section = 'overview' }: { section?: HomeSection }) {
  return (
    <PublicShell>
      <section className="community-intro">
        <div>
          <p className="community-intro-kicker">
            <Phase />
            <span>
              <Globe2 size={16} aria-hidden="true" />
              Public development
            </span>
          </p>
          <p className="community-initiative">{brand.community.initiative}</p>
          <h1>{brand.community.headline}</h1>
          <h2>{brand.community.tagline}</h2>
        </div>
        <div className="community-intro-actions">
          <ContributionAction label="Help build intelligence" />
          <Link href="/project/contribute" className={buttonClass('secondary')}>
            Contribution guide <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <span>
            <Globe2 size={14} aria-hidden="true" />
            Explore without an account.
          </span>
        </div>
      </section>
      <PublicTabs home section={section} />
      <div className="community-layout">
        <div className="community-column">
          {section === 'overview' ? (
            <>
              <ModelPanel />
              <OpportunitiesPanel />
              <DecisionsPanel />
            </>
          ) : section === 'models' ? (
            <ModelPanel title="Models" />
          ) : (
            <PublicSectionContent section={section} />
          )}
        </div>
        <SectionSidebar home section={section} />
      </div>
      <Ecosystem />
    </PublicShell>
  );
}
