import Link from 'next/link';
import { Globe2, ArrowUpRight } from 'lucide-react';
import { brand } from '@neumae/brand';
import { buttonClass } from '@neumae/ui';
import { PublicShell, PublicTabs, Phase, Ecosystem } from './shared';
import { ContributionAction } from './actions';
import {
  ActivityPanel,
  ContributorsPanel,
  DecisionsPanel,
  GroupsPanel,
  ModelPanel,
  OpportunitiesPanel,
  RecognitionPanel,
} from './panels';

export function CommunityHome() {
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
          <p className="community-intro-copy">
            Our goal is to build frontier AI through open-source research, public collaboration and
            the collective expertise of humanity.
          </p>
          <p className="community-disclaimer">
            Development preview · Model access and licensing are pending. Dedicated compute is a
            separate service.
          </p>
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
      <PublicTabs home />
      <div className="community-layout">
        <div className="community-column">
          <ModelPanel />
          <OpportunitiesPanel />
          <DecisionsPanel />
        </div>
        <aside className="community-column" aria-label="Project community">
          <ContributorsPanel />
          <GroupsPanel />
          <ActivityPanel />
          <RecognitionPanel />
        </aside>
      </div>
      <Ecosystem />
    </PublicShell>
  );
}
