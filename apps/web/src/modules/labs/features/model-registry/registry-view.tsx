import Link from 'next/link';
import {
  ArrowUpRight,
  FileText,
  Code2,
  ScanLine,
  Search,
  Box,
  Play,
  ArrowRight,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select, EmptyState, buttonClass } from '@neumae/ui';
import type { RegistryFilter } from '@neumae/contracts';
import type { Model } from '../../domain/model';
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
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Research / Registry</p>
          <h1>Model registry</h1>
          <p className="lead">Explore model records, versions and research documentation.</p>
        </div>
        <div className="release-heading-actions">
          <Badge tone="info">Preview data</Badge>
          <Link href="/contribute" className={buttonClass('secondary')}>
            Contribute
          </Link>
          <Link href="/labs/playground" className={buttonClass()}>
            <Play size={16} /> Open playground
          </Link>
        </div>
      </header>
      <Card className="registry-intro">
        <div className="intro-icon">
          <Box size={24} strokeWidth={1.6} />
        </div>
        <div className="intro-content">
          <h2>Open model research</h2>
          <p>
            Review how model releases will be presented. These entries are fictional examples, not
            released or deployable models.
          </p>
        </div>
        <div className="intro-count">
          <span>{total}</span>
          <small>example records</small>
        </div>
      </Card>
      <section className="registry-section" aria-labelledby="all-models">
        <div className="section-heading">
          <h2 id="all-models">All models</h2>
          <span className="result-count">
            {models.length} of {total}
          </span>
        </div>
        <form className="filter-row" action="/labs/models" method="get">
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
        </form>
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
                    <ArrowUpRight className="model-arrow" size={18} />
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
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <Card className="release-contribute">
        <div>
          <h2>Build intelligence together</h2>
          <p>
            Researchers, engineers and data contributors can explore the onboarding preview. Formal
            contributor applications are planned for UI-06.
          </p>
        </div>
        <Link href="/sign-up" className={buttonClass('secondary')}>
          Explore contribution <ArrowRight size={16} />
        </Link>
      </Card>
      <Card className="notice">
        <p>
          <strong>Release readiness.</strong> Actual model cards, licensing, independent evaluations
          and release approvals will be required before a model can be published.
        </p>
      </Card>
    </div>
  );
}
