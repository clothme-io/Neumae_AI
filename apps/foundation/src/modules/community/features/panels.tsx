import Link from 'next/link';
import {
  Activity,
  Award,
  Brain,
  UsersRound,
  Layers,
  Target,
  ScrollText,
  CheckCircle2,
  GitPullRequest,
  Package,
  ArrowRight,
  ShieldCheck,
  FlaskConical,
} from 'lucide-react';
import { Badge, Card } from '@neumae/ui';
import { flagship, foundingDecisions, workstreams } from '../domain/project';
import { ArrowLink, ProjectPanel, ProjectSymbol, SidePanel, workstreamIcons } from './shared';
import { ContributionAction } from './actions';
import { ConnectedPublicModels } from '@/modules/labs/client';

export function ContributorsPanel() {
  return (
    <SidePanel title="Contributors" Icon={UsersRound} phase>
      <div className="community-people">
        <span className="community-people-icon">
          <UsersRound size={27} aria-hidden="true" />
        </span>
        <div>
          <h3>Help form the founding community.</h3>
          <p>Members can opt in to public profiles and verified contributions after admission.</p>
        </div>
      </div>
      <div className="community-side-actions">
        <ContributionAction />
        <ArrowLink href="/project/contributors">Contributor directory</ArrowLink>
      </div>
      <div className="community-side-separator">
        <strong>Core Maintainers</strong>
        <p>Designations to be confirmed.</p>
      </div>
    </SidePanel>
  );
}

export function GroupsPanel() {
  return (
    <SidePanel title="Working groups" Icon={Layers}>
      <p>Proposed areas for our first collaborators.</p>
      <ul className="community-groups">
        {workstreams.map((w) => {
          const Icon = workstreamIcons[w.id];
          return (
            <li key={w.id}>
              <Link href={`/project/working-groups#${w.id}`}>
                <Icon size={18} aria-hidden="true" />
                {w.name}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
      <ArrowLink href="/project/working-groups">Explore working groups</ArrowLink>
    </SidePanel>
  );
}
export function ActivityPanel() {
  return (
    <SidePanel title="Project activity" Icon={Activity}>
      <div className="community-activity">
        <GitPullRequest size={25} aria-hidden="true" />
        <div>
          <strong>Follow the work as it develops.</strong>
          <p>
            Public proposals, validated contributions and release decisions will appear here when
            recorded.
          </p>
        </div>
      </div>
      <ArrowLink href="/project/activity">Follow project progress</ArrowLink>
    </SidePanel>
  );
}
export function RecognitionPanel() {
  return (
    <SidePanel title="Shared recognition" Icon={Award}>
      <p>
        Meaningful contributions are independently validated and attributed. Approved contributors
        may receive compute support and funded rewards.
      </p>
      <ArrowLink href="/contribute">Contributor programme</ArrowLink>
    </SidePanel>
  );
}
export function ModelPanel({ title = 'Models' }: { title?: string }) {
  if (process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected')
    return (
      <ProjectPanel title={title} Icon={Brain}>
        <div className="community-panel-body">
          <ConnectedPublicModels />
        </div>
      </ProjectPanel>
    );
  return (
    <ProjectPanel title={title} Icon={Brain}>
      <div className="community-panel-body">
        <div className="community-model-top">
          <ProjectSymbol />
          <div>
            <h3>{flagship.publicTitle}</h3>
            <div className="community-model-meta">
              <Badge tone="info">{flagship.developmentStatus}</Badge>
            </div>
          </div>
        </div>
        <Card className="community-model-development community-empty">
          <FlaskConical size={30} aria-hidden="true" />
          <h3>The model is under development.</h3>
          <p>
            We are building our first frontier model to form the basis for open research and
            community-driven improvements. Researchers, engineers and data contributors will help
            shape its development.
          </p>
          <ContributionAction />
        </Card>
        <p className="community-model-release-note">
          Model releases, technical documentation and evaluation results will be published here as
          they become available.
        </p>
      </div>
    </ProjectPanel>
  );
}
export function OpportunitiesPanel({ detailed = false }: { detailed?: boolean }) {
  return (
    <ProjectPanel
      title="Find something to contribute"
      Icon={Target}
      link={{ href: '/project/contribute', label: 'Contribution opportunities' }}
    >
      <p className="community-panel-caption">
        Choose an area of interest. Contributors can participate through research, engineering or
        knowledge expertise.
      </p>
      <div
        className={detailed ? 'community-opportunity-list detailed' : 'community-opportunity-list'}
      >
        {workstreams.map((w) => {
          const Icon = workstreamIcons[w.id];
          return (
            <Link key={w.id} href={`/project/working-groups#${w.id}`}>
              <span className="community-topic-icon">
                <Icon size={22} aria-hidden="true" />
              </span>
              <div>
                <h3>{w.name}</h3>
                <p>{w.description}</p>
              </div>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </ProjectPanel>
  );
}
export function DecisionsPanel() {
  return (
    <ProjectPanel
      title="Founding decisions"
      Icon={ScrollText}
      link={{ href: '/project/standards', label: 'Decision summaries' }}
    >
      <p className="community-panel-caption">
        Founder-approved policy directions; public summaries and operating details are pending final
        review.
      </p>
      {foundingDecisions.map((d) => (
        <div key={d.id} className="community-policy-row">
          <CheckCircle2 size={19} className="community-approved" aria-hidden="true" />
          <div>
            <h3>{d.title}</h3>
            <p>{d.description}</p>
          </div>
          <Badge tone="success">Approved</Badge>
        </div>
      ))}
    </ProjectPanel>
  );
}
export function GovernancePanel() {
  return (
    <SidePanel title="Governance & trust" Icon={ShieldCheck}>
      <p>
        Independent scientific review, contribution attribution and model release authorization.
      </p>
      <ArrowLink href="/project/standards">Governance principles</ArrowLink>
    </SidePanel>
  );
}
export function StatusPanel() {
  if (process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected')
    return (
      <SidePanel title="Project status" Icon={Brain}>
        <ConnectedPublicModels summary />
        <p className="community-note">Weight storage and live inference are not connected.</p>
      </SidePanel>
    );
  return (
    <SidePanel title="Project status" Icon={Brain}>
      <div className="community-status-badge">
        <Badge tone="info">{flagship.developmentStatus}</Badge>
      </div>
      <dl className="community-status">
        <div>
          <dt>Target</dt>
          <dd>First baseline</dd>
        </div>
        <div>
          <dt>Release</dt>
          <dd>Not released</dd>
        </div>
        <div>
          <dt>Access terms</dt>
          <dd>Pending approval</dd>
        </div>
      </dl>
      <p className="community-note">Model weights and live inference are not available yet.</p>
    </SidePanel>
  );
}
export function ReleasePanel() {
  if (process.env.NEXT_PUBLIC_NEUMAE_ACCOUNT_MODE === 'connected')
    return (
      <SidePanel title="Latest release" Icon={Package}>
        <ConnectedPublicModels summary />
        <ArrowLink href="/project/releases">Release history</ArrowLink>
      </SidePanel>
    );
  return (
    <SidePanel title="Latest release" Icon={Package}>
      <h3>No release yet</h3>
      <p>Model releases and associated artifacts will appear here.</p>
    </SidePanel>
  );
}
