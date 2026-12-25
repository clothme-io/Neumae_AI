import Link from 'next/link';
import { FileText, Code2, ScanLine, Search, Play } from 'lucide-react';
import { brand, productName } from '@neumae/brand';
import { Badge, Button, Card, Input, Select, EmptyState, buttonClass } from '@neumae/ui';
import type { RegistryFilter } from '@neumae/contracts';
import type { Model } from '../../domain/model';
import { RegistryFilterForm } from './registry-filter-form';
import { ModelContributionAction, ModelContributionBanner } from './model-contribution-entry';
export function parseRegistryFilter(
  params: Record<string, string | string[] | undefined>,
): RegistryFilter {
  const capability = params.capability;
  return {
    query: typeof params.q === 'string' ? params.q.slice(0, 120) : '',
    capability:
      capability === 'Text' || capability === 'Code' || capability === 'Multimodal'
        ? capability
        : 'All',
    stage:
      params.stage === 'Research' || params.stage === 'Candidate' || params.stage === 'Archive'
        ? params.stage
        : 'All',
  };
}
const glyphs = { Text: FileText, Code: Code2, Multimodal: ScanLine };
export function RegistryView({
  models,
  total,
  filter,
}: {
  models: readonly Model[];
  total: number;
  filter: RegistryFilter;
}) {
  return (
    <div className="page-stack labs-registry-refined">
      <header className="labs-registry-hero">
        <div className="labs-registry-hero-copy">
          <p className="eyebrow">{productName('labs')}</p>
          <h1>Model registry</h1>
          <p className="lead">
            Discover the models, explore their research and follow each version from development to
            release.
          </p>
          <div className="labs-hero-actions">
            <Link href="/labs/playground" className={buttonClass()}>
              <Play size={16} /> Open playground
            </Link>
            <Link href="/project" className={buttonClass('secondary')}>
              {brand.community.flagshipName} project
            </Link>
            <ModelContributionAction />
          </div>
        </div>
        <div className="labs-preview-summary">
          <Badge tone="info">Preview data</Badge>
          <strong>{total} example model records</strong>
          <p>
            These are fictional research records. No model weights or deployable models have been
            released.
          </p>
          <span>Model cards · Evaluations · Versions · Licensing</span>
        </div>
      </header>
      <section className="registry-section" aria-labelledby="all-models">
        <div className="section-heading">
          <h2 id="all-models">All models</h2>
          <span className="result-count">
            {models.length} of {total}
          </span>
        </div>
        <RegistryFilterForm key={JSON.stringify(filter)}>
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search models</span>
            <Input
              name="q"
              defaultValue={filter.query}
              placeholder="Search models…"
              maxLength={120}
            />
          </label>
          <label className="filter-field">
            <span className="sr-only">Capability</span>
            <Select name="capability" defaultValue={filter.capability}>
              <option value="All">All capabilities</option>
              <option>Text</option>
              <option>Code</option>
              <option>Multimodal</option>
            </Select>
          </label>
          <label className="filter-field">
            <span className="sr-only">Release stage</span>
            <Select name="stage" defaultValue={filter.stage ?? 'All'}>
              <option value="All">All stages</option>
              <option>Research</option>
              <option>Candidate</option>
              <option>Archive</option>
            </Select>
          </label>
          <Button variant="secondary" type="submit">
            Filter
          </Button>
          {(filter.query ||
            filter.capability !== 'All' ||
            (filter.stage && filter.stage !== 'All')) && (
            <Link className="text-link" href="/labs/models">
              Clear
            </Link>
          )}
        </RegistryFilterForm>
        {models.length === 0 ? (
          <EmptyState
            icon={<Search size={23} />}
            title="No matching models"
            description="Try another term or capability."
            action={
              <Link className={buttonClass('secondary')} href="/labs/models">
                Clear filters
              </Link>
            }
          />
        ) : (
          <div className="model-grid">
            {models.map((model) => {
              const Glyph = glyphs[model.capability];
              return (
                <Link className="model-card" href={`/labs/models/${model.id}`} key={model.id}>
                  <div className="model-card-top">
                    <span className="model-icon">
                      <Glyph size={22} strokeWidth={1.7} />
                    </span>
                  </div>
                  <div className="model-title">
                    <h3>{model.displayName}</h3>
                    <span className="code-label">v{model.version}</span>
                  </div>
                  <p>{model.description}</p>
                  <div className="model-footer">
                    <Badge>{model.capability}</Badge>
                    <Badge tone={model.stage === 'Candidate' ? 'warning' : 'neutral'}>
                      {model.stage}
                    </Badge>
                  </div>
                  <span className="labs-model-action">View model</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <ModelContributionBanner>
        <div>
          <p className="eyebrow">Founding Contributor Programme</p>
          <h2>Help build the next generation of intelligence.</h2>
          <p>
            Research, engineering and data contributions are welcome. You can contribute knowledge
            without writing code.
          </p>
        </div>
      </ModelContributionBanner>
      <Card className="notice">
        <p>
          <strong>Release readiness.</strong> Actual model cards, licensing, independent evaluations
          and release approvals will be required before a model can be published.
        </p>
      </Card>
    </div>
  );
}
