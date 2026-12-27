import Link from 'next/link';
import { Button, Card, Badge, buttonClass } from '@neumae/ui';
import { ThemeControl } from '@neumae/account/chrome';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Code2,
  Database,
  FlaskConical,
  Activity,
  ShieldCheck,
  GitPullRequest,
  Server,
  Award,
  Users,
  BookOpen,
  Layers3,
} from 'lucide-react';
import { ecosystem } from '@/components/chrome';
import { SharedSuccessProgramme } from '@/modules/shared-success';
import { type Studio, type PreviewTab, type PreviewRecord, tabHref } from '../domain/catalog';
import { RecordList } from './record-list';
import { TrainingConfig } from './training-config';

const work = [
  {
    label: 'Explore models',
    detail: 'Architectures and checkpoint lineage',
    href: '/workspace/models',
    Icon: Box,
  },
  {
    label: 'Research workspace',
    detail: 'Notebooks, environments and collaboration',
    href: '/workspace/research',
    Icon: Code2,
  },
  {
    label: 'Analyze weights',
    detail: 'Inspect tensors and compare changes',
    href: '/workspace/weights',
    Icon: Layers3,
  },
  {
    label: 'Train a model',
    detail: 'Guided and advanced configuration',
    href: '/workspace/training',
    Icon: Activity,
  },
  {
    label: 'Run experiments',
    detail: 'Hypotheses and reproducibility',
    href: '/workspace/experiments',
    Icon: FlaskConical,
  },
  {
    label: 'Evaluate models',
    detail: 'Benchmarks, validation and regressions',
    href: '/workspace/evaluation',
    Icon: ShieldCheck,
  },
  {
    label: 'Contribute datasets',
    detail: 'Knowledge, annotation and provenance',
    href: '/workspace/datasets',
    Icon: Database,
  },
  {
    label: 'Manage compute',
    detail: 'Allocations, grants and runtime sessions',
    href: '/workspace/compute',
    Icon: Server,
  },
  {
    label: 'Propose an improvement',
    detail: 'Technical specifications and evidence',
    href: '/workspace/proposals',
    Icon: GitPullRequest,
  },
  {
    label: 'Review research',
    detail: 'Independent assessment and objections',
    href: '/workspace/review',
    Icon: ShieldCheck,
  },
  {
    label: 'Integrate & release',
    detail: 'Compatibility, candidates and publication',
    href: '/workspace/releases',
    Icon: Box,
  },
  {
    label: 'Rewards & recognition',
    detail: 'Attribution, grants and Shared Success',
    href: '/workspace/rewards',
    Icon: Award,
  },
] as const;
export function WorkspaceOverview() {
  return (
    <div className="ai-workspace-page">
      <div className="ai-page-heading">
        <div>
          <p className="ai-eyebrow">Contributor workspace</p>
          <h1>Developing intelligence, together.</h1>
          <p>
            Continue your research, contribute knowledge, or explore a new way to improve models.
          </p>
        </div>
        <Link href="/contribute" className={buttonClass('secondary')}>
          Contributor programme <ArrowRight size={15} />
        </Link>
      </div>
      <section className="ai-workspace-welcome">
        <div>
          <h2>Open model development</h2>
          <p>Research, experiment, evaluate and propose improvements in one shared environment.</p>
          <Link href="/workspace/models" className="ai-text-link">
            Explore Model Development Hub <ArrowRight size={16} />
          </Link>
        </div>
        <div className="ai-welcome-mark">
          <Box size={70} strokeWidth={0.8} aria-hidden />
        </div>
      </section>
      <div className="ai-workspace-section-heading">
        <h2>Start contributing</h2>
        <Link href="/docs" className="ai-text-link">
          Getting started <ArrowRight size={15} />
        </Link>
      </div>
      <div className="ai-work-grid">
        {work.map(({ label, detail, href, Icon }) => (
          <Link key={href} href={href}>
            <Icon size={23} strokeWidth={1.5} aria-hidden />
            <div>
              <h3>{label}</h3>
              <p>{detail}</p>
            </div>
            <ArrowRight size={15} aria-hidden />
          </Link>
        ))}
      </div>
      <div className="ai-overview-bottom">
        <Card>
          <Users size={22} />
          <h3>Build with the community</h3>
          <p>Discover contribution disciplines and independently reviewed research.</p>
          <Link href="/workspace/contributors" className="ai-text-link">
            Contributors <ArrowRight size={15} />
          </Link>
        </Card>
        <Card>
          <BookOpen size={22} />
          <h3>Understand Shared Success</h3>
          <p>Eligible contributors share 5% of positive annual approved commercial-group EDS.</p>
          <Link href="/workspace/rewards/shared-success" className="ai-text-link">
            Shared Success <ArrowRight size={15} />
          </Link>
        </Card>
      </div>
    </div>
  );
}
export function StudioView({
  studioKey,
  studio,
  tab,
  record,
}: {
  studioKey: string;
  studio: Studio;
  tab: PreviewTab;
  record?: PreviewRecord;
}) {
  const selectedPath = tabHref(studioKey, tab);
  const baseHref = `/workspace/${studioKey}/${tab.slug}`;
  const share = studioKey === 'rewards' && tab.slug === 'shared-success';
  const training = studioKey === 'training' && ['guided', 'advanced'].includes(tab.slug);
  const settings = studioKey === 'settings' && tab.slug === 'overview';
  const docs = studioKey === 'documentation';
  const help = studioKey === 'contributors' && tab.slug === 'application';
  return (
    <div className="ai-workspace-page">
      <div className="ai-page-heading">
        <div>
          <h1>{studio.title}</h1>
          <p>{studio.description}</p>
        </div>
        {!(share || training || settings || docs || help) && (
          <div className="ai-disabled-action">
            <Button disabled aria-describedby="operation-gate">
              {tab.action}
            </Button>
            <span id="operation-gate">Backend integration required</span>
          </div>
        )}
        {help && (
          <Link href="/register" className={buttonClass('secondary')}>
            Contributor onboarding <ArrowRight size={15} />
          </Link>
        )}
      </div>
      {studio.metrics.length > 0 && (
        <div className="ai-metrics">
          {studio.metrics.map((metric) => (
            <Card key={metric.label}>
              <p>{metric.label}</p>
              <strong>{metric.value}</strong>
            </Card>
          ))}
        </div>
      )}
      <nav aria-label={`${studio.title} sections`} className="ai-tabs">
        {studio.tabs.map((t) => (
          <Link
            key={t.slug}
            href={tabHref(studioKey, t)}
            aria-current={tab.slug === t.slug ? 'page' : undefined}
          >
            {t.title}
          </Link>
        ))}
      </nav>
      {record ? (
        <section className="ai-detail">
          <Link href={selectedPath} className="ai-text-link">
            <ArrowLeft size={15} /> Back to {tab.title}
          </Link>
          <Card>
            <div className="ai-section-heading compact">
              <h2>{record.title}</h2>
              <Badge>{record.status}</Badge>
            </div>
            <p>{record.detail}</p>
            <dl className="ai-detail-list">
              <div>
                <dt>Identifier</dt>
                <dd>{record.id}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{record.kind}</dd>
              </div>
              <div>
                <dt>Data source</dt>
                <dd>Illustrative fixture</dd>
              </div>
              <div>
                <dt>Live operations</dt>
                <dd>Not enabled</dd>
              </div>
            </dl>
            <div className="ai-policy-note">
              This detail is a preview record, not a persistent scientific result or a financial
              entitlement.
            </div>
          </Card>
        </section>
      ) : (
        <section className="ai-tab-content">
          <div className="ai-tab-heading">
            <h2>{tab.title}</h2>
            <p>{tab.description}</p>
          </div>
          {share ? (
            <SharedSuccessProgramme cloudUrl={ecosystem.cloud} />
          ) : training ? (
            <TrainingConfig advanced={tab.slug === 'advanced'} />
          ) : settings ? (
            <Card>
              <h3>Color theme</h3>
              <p className="ai-small">Select light, dark or follow your system preference.</p>
              <ThemeControl />
            </Card>
          ) : (
            <>
              {tab.records.length > 0 ? (
                <RecordList
                  key={tab.slug}
                  title={tab.title}
                  records={tab.records}
                  baseHref={baseHref}
                />
              ) : (
                <div className="ai-empty ai-empty-small">
                  <h3>No connected records</h3>
                  <p>
                    {studioKey === 'rewards' && tab.slug === 'payments'
                      ? 'No payment has been initiated. Approved statements and recorded payments will appear only after authorized financial integration.'
                      : 'This section will show authorized data when the corresponding backend service is connected.'}
                  </p>
                </div>
              )}
              {studioKey === 'rewards' && tab.slug === 'overview' && (
                <div className="ai-inline-note">
                  <Award size={22} />
                  <p>
                    5% of positive annual approved commercial-group EDS is allocated to eligible
                    independent contributors; funded awards are separate.
                  </p>
                  <Link href="/workspace/rewards/shared-success" className="ai-text-link">
                    Explore Shared Success <ArrowRight size={15} />
                  </Link>
                </div>
              )}
              {docs && (
                <Link href="/docs" className="ai-text-link">
                  Public documentation <ArrowRight size={15} />
                </Link>
              )}
              {studioKey === 'training' && tab.slug === 'overview' && (
                <div className="ai-actions">
                  <Link href="/workspace/training/guided" className={buttonClass('primary')}>
                    Guided setup
                  </Link>
                  <Link href="/workspace/training/advanced" className={buttonClass('secondary')}>
                    Advanced setup
                  </Link>
                </div>
              )}
              {studioKey === 'compute' && tab.slug === 'donations' && (
                <a href={ecosystem.cloud} className="ai-text-link">
                  Neumae Cloud <ArrowRight size={15} />
                </a>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
