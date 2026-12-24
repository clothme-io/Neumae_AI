import Link from 'next/link';
import { ArrowLeft, FlaskConical, Play } from 'lucide-react';
import { Badge, Card, buttonClass } from '@neumae/ui';
import type { ModelReleaseDto, RegistryModelDto } from '@neumae/contracts';
import {
  modelHref,
  playgroundHref,
  ReleaseOverview,
  ModelCardPanel,
  EvaluationsPanel,
  VersionsPanel,
  LicensingPanel,
} from './release-panels';
export const releaseTabs = [
  'overview',
  'model-card',
  'evaluations',
  'versions',
  'licensing',
] as const;
export type ReleaseTab = (typeof releaseTabs)[number];
const labels: Record<ReleaseTab, string> = {
  overview: 'Overview',
  'model-card': 'Model card',
  evaluations: 'Evaluations',
  versions: 'Versions',
  licensing: 'Licensing',
};
export function parseReleaseTab(value: unknown): ReleaseTab {
  return typeof value === 'string' && releaseTabs.includes(value as ReleaseTab)
    ? (value as ReleaseTab)
    : 'overview';
}
export function ModelDetail({
  model,
  release,
  history,
  tab,
}: {
  model: RegistryModelDto;
  release: ModelReleaseDto;
  history: readonly ModelReleaseDto[];
  tab: ReleaseTab;
}) {
  return (
    <div className="page-stack model-release-page labs-release-refined">
      <Link className="text-link back-link" href="/labs/models">
        <ArrowLeft size={16} /> All models
      </Link>
      <header className="model-release-heading">
        <div className="release-heading-icon">
          <FlaskConical size={30} />
        </div>
        <div>
          <p className="eyebrow">Model documentation</p>
          <div className="release-title-row">
            <h1>{model.displayName}</h1>
            <Badge tone="warning">Not released</Badge>
          </div>
          <p className="lead">{model.description}</p>
          <div className="release-tags">
            <Badge>{model.capability}</Badge>
            <Badge>{release.stage}</Badge>
            <span className="code-label">v{release.version}</span>
            <span className="result-count">Synthetic example</span>
          </div>
        </div>
        <div className="release-heading-actions">
          <Link className={buttonClass('primary')} href={playgroundHref(model.id, release.version)}>
            <Play size={16} /> Preview playground
          </Link>
          <Link className={buttonClass('secondary')} href="/contribute">
            Become a contributor
          </Link>
        </div>
      </header>
      <div className="labs-release-notice">
        <strong>Research preview, not a public release.</strong>
        <span>
          Explore the documentation and scripted playground. Weights and live inference are
          unavailable.
        </span>
      </div>
      <nav className="workspace-tabs release-tabs" aria-label="Model release information">
        {releaseTabs.map((item) => (
          <Link
            key={item}
            className={`workspace-tab ${tab === item ? 'active' : ''}`}
            href={modelHref(model.id, release.version, item)}
            aria-current={tab === item ? 'page' : undefined}
          >
            {labels[item]}
          </Link>
        ))}
      </nav>
      {tab === 'overview' && <ReleaseOverview model={model} release={release} />}
      {tab === 'model-card' && <ModelCardPanel release={release} />}
      {tab === 'evaluations' && <EvaluationsPanel release={release} />}
      {tab === 'versions' && <VersionsPanel model={model} release={release} history={history} />}
      {tab === 'licensing' && <LicensingPanel release={release} />}
      <Card className="release-contribute labs-contribution-banner">
        <div>
          <h2>Help build the intelligence</h2>
          <p>
            Discover how researchers, engineers and subject experts can help improve models like
            this one. Explore the application preview.
          </p>
        </div>
        <Link className={buttonClass('primary')} href="/contribute">
          Explore contribution
        </Link>
      </Card>
    </div>
  );
}
