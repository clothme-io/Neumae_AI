import type { HomeSection, PublicSection } from '../domain/project';
import {
  ActivityPanel,
  ContributorsPanel,
  GovernancePanel,
  GroupsPanel,
  RecognitionPanel,
  ReleasePanel,
  StatusPanel,
} from './panels';

const sidebarPanels = {
  models: [StatusPanel, ReleasePanel, GovernancePanel],
  roadmap: [StatusPanel, GroupsPanel, ReleasePanel],
  improvements: [GovernancePanel, ActivityPanel, ContributorsPanel],
  research: [GroupsPanel, StatusPanel, GovernancePanel],
  datasets: [GovernancePanel, GroupsPanel, RecognitionPanel],
  contributors: [ContributorsPanel, RecognitionPanel, GroupsPanel],
  'working-groups': [ContributorsPanel, RecognitionPanel, GovernancePanel],
  releases: [ReleasePanel, StatusPanel, GovernancePanel],
  discussions: [ActivityPanel, GroupsPanel, ContributorsPanel],
  standards: [GovernancePanel, RecognitionPanel, StatusPanel],
  activity: [ReleasePanel, GovernancePanel, ContributorsPanel],
  contribute: [ContributorsPanel, RecognitionPanel, GroupsPanel],
} as const;
const homeOverview = [ContributorsPanel, GroupsPanel, ActivityPanel, RecognitionPanel];
const projectOverview = [
  StatusPanel,
  ContributorsPanel,
  GroupsPanel,
  ReleasePanel,
  GovernancePanel,
];

export function SectionSidebar({
  section,
  home = false,
}: {
  section: HomeSection | PublicSection;
  home?: boolean;
}) {
  const panels =
    section === 'overview' ? (home ? homeOverview : projectOverview) : sidebarPanels[section];
  return (
    <aside
      className="community-column"
      aria-label={home ? 'Project community' : 'Model project information'}
    >
      {panels.map((Panel) => (
        <Panel key={Panel.name} />
      ))}
    </aside>
  );
}
