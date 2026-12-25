import Link from 'next/link';
import {
  Globe2,
  Scale,
  GitBranch,
  BookOpen,
  Map,
  GitPullRequest,
  Target,
  UsersRound,
  Layers,
  FlaskConical,
  Database,
  Package,
  MessageCircle,
  Activity,
  ShieldCheck,
  ScrollText,
} from 'lucide-react';
import { brand } from '@neumae/brand';
import { Badge, Card, buttonClass } from '@neumae/ui';
import { flagship, foundingDecisions, workstreams, type PublicSection } from '../domain/project';
import {
  PublicShell,
  PublicTabs,
  Phase,
  ProjectSymbol,
  ProjectPanel,
  Roadmap,
  ArrowLink,
  Ecosystem,
  workstreamIcons,
} from './shared';
import { ContributionAction } from './actions';
import {
  ActivityPanel,
  ContributorsPanel,
  DecisionsPanel,
  GroupsPanel,
  OpportunitiesPanel,
  GovernancePanel,
  StatusPanel,
  ReleasePanel,
} from './panels';

function Overview() {
  return (
    <>
      <ProjectPanel
        title="Project overview"
        Icon={BookOpen}
        link={{ href: '/project/standards', label: 'Development charter' }}
      >
        <div className="community-panel-body community-readme">
          <h2>Building frontier intelligence together.</h2>
          <p>
            The project aims to develop capable, trustworthy intelligence through shared research,
            engineering and knowledge. Contributions follow reproducible evidence, independent
            review, controlled integration and authorized release.
          </p>
        </div>
        <div className="community-panel-links">
          <Link href="/project/contribute">
            <BookOpen size={17} aria-hidden="true" />
            Contribution guide
          </Link>
          <Link href="/project/standards">
            <ScrollText size={17} aria-hidden="true" />
            Project charter
          </Link>
          <Link href="/project/improvements">
            <ShieldCheck size={17} aria-hidden="true" />
            Review process
          </Link>
        </div>
      </ProjectPanel>
      <ProjectPanel
        title="Development roadmap"
        Icon={Map}
        link={{ href: '/project/roadmap', label: 'Full roadmap' }}
      >
        <div className="community-panel-body">
          <Roadmap />
        </div>
      </ProjectPanel>
      <ProjectPanel
        title="Ways to contribute"
        Icon={Target}
        link={{ href: '/project/contribute', label: 'All opportunities' }}
      >
        <p className="community-panel-caption">
          Proposed founding work · Specific tasks will be confirmed by maintainers.
        </p>
        {[
          [
            'Architecture and training design',
            'Review choices for the initial model architecture.',
            'Engineering',
            'engineering',
          ],
          [
            'Multilingual knowledge curation',
            'Prepare and validate rights-cleared language datasets.',
            'Data',
            'data',
          ],
          [
            'Baseline evaluation protocol',
            'Design repeatable reasoning and safety assessments.',
            'Research',
            'evaluation',
          ],
        ].map(([title, description, tag, id]) => (
          <Link
            className="community-policy-row community-linked-row"
            key={id}
            href={`/project/working-groups#${id}`}
          >
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <Badge>{tag}</Badge>
          </Link>
        ))}
      </ProjectPanel>
      <ActivityPanel />
    </>
  );
}
function WorkingGroups() {
  return (
    <ProjectPanel title="Proposed working groups" Icon={Layers}>
      <p className="community-panel-caption">
        Areas of collaboration proposed for the founding phase; no groups or maintainers have been
        appointed yet.
      </p>
      {workstreams.map((w) => {
        const Icon = workstreamIcons[w.id];
        return (
          <div id={w.id} key={w.id} className="community-group-detail">
            <span className="community-topic-icon">
              <Icon size={22} aria-hidden="true" />
            </span>
            <div>
              <h3>{w.name}</h3>
              <p>{w.description}</p>
              <Link
                className={buttonClass('secondary', 'sm')}
                href={`/contribute/apply?track=${w.track}`}
              >
                Explore application
              </Link>
            </div>
            <Badge>Proposed</Badge>
          </div>
        );
      })}
    </ProjectPanel>
  );
}
function Standards() {
  return (
    <>
      <DecisionsPanel />
      <ProjectPanel title="Governance principles" Icon={ShieldCheck}>
        <div className="community-panel-body community-readme">
          <h3>Independent review and governed release</h3>
          <p>
            Technical proposals, scientific review, model release authorization and contributor
            reward oversight are separate responsibilities. Customer-owned and confidential
            intelligence is not part of the public project.
          </p>
          <h3>Open development and ownership</h3>
          <p>
            Public research and versioned specifications support collaboration. Artifact, model and
            dataset licenses and public disclosure decisions require separate approval. Commercial
            compute is separately metered.
          </p>
          <h3>Contribution recognition</h3>
          <p>
            Validated work may qualify for funded rewards and the approved eligible-surplus
            programme when operational. Admission is not a financial commitment.
          </p>
        </div>
      </ProjectPanel>
      <ProjectPanel title="Founding policy index" Icon={ScrollText}>
        <div className="community-panel-body">
          <ul className="community-bullets">
            {foundingDecisions.map((d) => (
              <li key={d.id}>{d.policy}</li>
            ))}
          </ul>
          <p className="community-note">
            These are founder-approved directions, not publication of the underlying private policy
            documents.
          </p>
        </div>
      </ProjectPanel>
    </>
  );
}
const publicEmptySections = {
  improvements: {
    title: 'Improvement proposals',
    Icon: GitPullRequest,
    summary:
      'Propose, test, independently review and integrate model improvements through a governed process.',
    empty: 'No public proposals recorded yet.',
    description:
      'Published proposal stages, authors, evidence and decisions will be visible here after review.',
    href: '/labs/proposals',
    link: 'Explore Labs proposal preview',
  },
  research: {
    title: 'Research',
    Icon: FlaskConical,
    summary: 'Research questions, experiments, reproducibility records and public findings.',
    empty: 'No public research findings recorded yet.',
    description:
      'Research results will be published only after appropriate review and disclosure approval.',
    href: '/labs/research',
    link: 'Explore Labs research preview',
  },
  datasets: {
    title: 'Datasets',
    Icon: Database,
    summary: 'Rights-cleared data, documented provenance, validation and versioned references.',
    empty: 'No public datasets released yet.',
    description: 'Only approved public dataset metadata and permitted artifacts will appear here.',
    href: '/labs/datasets',
    link: 'Explore Labs dataset preview',
  },
  releases: {
    title: 'Model releases',
    Icon: Package,
    summary:
      'Versioned model cards, approved artifacts, evaluation evidence and release decisions.',
    empty: 'No model released yet.',
    description:
      'The model does not have approved weights, licensing or live inference. Release information will appear after authorization.',
    href: '/labs/models',
    link: 'Explore example model registry',
  },
  discussions: {
    title: 'Discussions',
    Icon: MessageCircle,
    summary: 'Public scientific and technical conversation around the project.',
    empty: 'No public discussions yet.',
    description:
      'Public discussion and moderation services are not connected in this development preview.',
    href: '/project/contribute',
    link: 'Explore ways to contribute',
  },
  activity: {
    title: 'Project activity',
    Icon: Activity,
    summary: 'Public contributions, decisions and releases in chronological order.',
    empty: 'No public contribution activity recorded yet.',
    description:
      'The founding policy directions are available as summaries. Verified public activity will appear as work is recorded.',
    href: '/project/standards',
    link: 'Read founding decisions',
  },
} as const;

function PublicSectionContent({ section }: { section: PublicSection }) {
  if (section === 'overview') return <Overview />;
  if (section === 'roadmap')
    return (
      <ProjectPanel title="Development roadmap" Icon={Map}>
        <div className="community-panel-body">
          <Roadmap />
          <p className="community-note">
            The proposed milestones do not imply actual training or release dates.
          </p>
        </div>
      </ProjectPanel>
    );
  if (section === 'working-groups') return <WorkingGroups />;
  if (section === 'standards') return <Standards />;
  if (section === 'contribute')
    return (
      <>
        <OpportunitiesPanel detailed />
        <ProjectPanel title="How to contribute" Icon={Target}>
          <div className="community-panel-body community-readme">
            <h3>From expertise to validated contribution</h3>
            <p>
              Explore a workstream, apply for contributor admission, then use authorized research or
              data environments. You can contribute knowledge without writing code.
            </p>
            <ContributionAction label="Apply to contribute" />
            <ArrowLink href="/contribute">Read the contributor programme</ArrowLink>
          </div>
        </ProjectPanel>
      </>
    );
  if (section === 'contributors')
    return (
      <ProjectPanel title="Contributor directory" Icon={UsersRound}>
        <div className="community-panel-body community-empty">
          <UsersRound size={32} aria-hidden="true" />
          <h3>No public contributor profiles yet</h3>
          <p>
            Founding contributors and maintainers will appear after admission, designation and
            consent to publish. Private profiles and sample identities are never shown in the public
            directory.
          </p>
          <ContributionAction label="Apply to contribute" />
        </div>
      </ProjectPanel>
    );
  const content = publicEmptySections[section];
  return (
    <ProjectPanel title={content.title} Icon={content.Icon}>
      <div className="community-panel-body community-readme">
        <p>{content.summary}</p>
        <Card className="community-empty">
          <content.Icon size={30} aria-hidden="true" />
          <h3>{content.empty}</h3>
          <p>{content.description}</p>
          <ArrowLink href={content.href}>{content.link}</ArrowLink>
        </Card>
      </div>
    </ProjectPanel>
  );
}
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
              Our first community-developed language model. Follow the research, shape its
              development and contribute to the work.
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
        <aside className="community-column" aria-label="Model project information">
          <StatusPanel />
          <ContributorsPanel />
          <GroupsPanel />
          <ReleasePanel />
          <GovernancePanel />
        </aside>
      </div>
      <Ecosystem />
    </PublicShell>
  );
}
