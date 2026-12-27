'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Card, Field, Select, TextField, buttonClass } from '@neumae/ui';
import {
  OperationsScope,
  type OperationsContext,
  type OperationsSelection,
} from './operations-scope';
import { useCloudProjects } from './project-preview';
import {
  filterProviderCandidates,
  providerPricingPages,
  toggleProviderComparison,
  validMarketplaceRequirements,
  type MarketplaceRequirements,
  type ProviderCandidate,
} from '../domain/marketplace';
import { infrastructureCatalog, infraHref, isInfraKind } from '../domain/infra-plans';
import { providers, regions } from '../domain/goals';
import { budgetCents, currency } from '../domain/cost-planner';
import { minimumMarkupPercent, transparentPrice } from '../domain/transparent-pricing';
import { MarkupControl } from './markup-control';

export function CloudMarketplace(context: OperationsContext) {
  return (
    <OperationsScope name="marketplace" context={context}>
      {(selection) => (
        <Marketplace
          key={selection.projectId + ':' + selection.environment}
          selection={selection}
        />
      )}
    </OperationsScope>
  );
}
function Marketplace({ selection }: { selection: OperationsSelection }) {
  const { prepareMarketplacePlan } = useCloudProjects();
  const router = useRouter();
  const project = selection.projects.find((p) => p.id === selection.projectId);
  const [input, setInput] = useState<MarketplaceRequirements>({
    kind: 'virtual',
    region: regions[0],
    budget: project?.budget ?? '',
    provider: providers[0],
  });
  const [advanced, setAdvanced] = useState(false);
  const [search, setSearch] = useState('');
  const [compare, setCompare] = useState<readonly ProviderCandidate[]>([]);
  const [error, setError] = useState(false);
  const [markup, setMarkup] = useState(minimumMarkupPercent);
  const [manualCosts, setManualCosts] = useState<Partial<Record<ProviderCandidate, string>>>({});
  const candidates = filterProviderCandidates(search);
  function change<K extends keyof MarketplaceRequirements>(
    key: K,
    value: MarketplaceRequirements[K],
  ) {
    setInput((current) => ({ ...current, [key]: value }));
    if (key === 'kind' || key === 'region') setManualCosts({});
    setError(false);
  }
  function continuePlan() {
    if (!project || project.example) return;
    const token = prepareMarketplacePlan(project.id, selection.environment, {
      ...input,
      markupPreference: markup,
    });
    if (token) router.push(infraHref(input.kind, project.id, selection.environment, token));
    else setError(true);
  }
  return (
    <div className="page-stack">
      <Alert title="No verified offers available">
        Provider pricing, capacity, region eligibility and terms are not connected. This directory
        is for planning only.
      </Alert>
      <div className="cloud-plan-grid">
        <Card className="cloud-service-detail">
          <h2>What do you need?</h2>
          <div className="cloud-project-tabs" role="group" aria-label="Provider selection mode">
            <Button
              variant={!advanced ? 'secondary' : 'ghost'}
              aria-pressed={!advanced}
              onClick={() => {
                setAdvanced(false);
                change('provider', providers[0]);
                setCompare([]);
                setManualCosts({});
                setSearch('');
              }}
            >
              Simple
            </Button>
            <Button
              variant={advanced ? 'secondary' : 'ghost'}
              aria-pressed={advanced}
              onClick={() => setAdvanced(true)}
            >
              Advanced
            </Button>
          </div>
          <Field id="market-kind" label="Resource">
            <Select
              id="market-kind"
              value={input.kind}
              onChange={(e) => {
                if (isInfraKind(e.target.value)) change('kind', e.target.value);
              }}
            >
              {infrastructureCatalog.map((item) => (
                <option key={item.kind} value={item.kind}>
                  {item.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="market-region" label="Region preference">
            <Select
              id="market-region"
              value={input.region}
              onChange={(e) => change('region', e.target.value)}
            >
              {regions.map((region) => (
                <option key={region}>{region}</option>
              ))}
            </Select>
          </Field>
          <TextField
            id="market-budget"
            label="Monthly budget preference (USD)"
            inputMode="decimal"
            value={input.budget}
            onChange={(e) => change('budget', e.target.value)}
            placeholder="50.00"
          />
          <p className="muted-copy">
            Your budget is a preference, not an estimate or an enforced spending limit.
          </p>
        </Card>
        <Card className="cloud-service-detail">
          <h2>Provider preference</h2>
          <p>{input.provider}</p>
          <MarkupControl id="market-markup" value={markup} onChange={setMarkup} />
          <p className="muted-copy">
            Actual supplier price and estimated total appear together once verified quotes are
            connected.
          </p>
          <p className="muted-copy">
            Neumae cannot recommend or rank providers until verified offers are available.
          </p>
          {advanced && (
            <Button variant="secondary" onClick={() => change('provider', providers[0])}>
              Use automatic selection preference
            </Button>
          )}
          <h3>Next step</h3>
          <p>
            Complete the resource configuration and review the plan in your selected environment.
          </p>
          {(!project || project.example) && (
            <p>
              Choose a non-example project or <Link href="/cloud/projects">create a project</Link>{' '}
              to continue.
            </p>
          )}
          {error && (
            <p role="alert">Unable to prepare the plan. Check your project and requirements.</p>
          )}
          <Button
            disabled={
              !project ||
              project.example ||
              !validMarketplaceRequirements({ ...input, markupPreference: markup })
            }
            onClick={continuePlan}
          >
            Continue to configuration
          </Button>
        </Card>
      </div>
      {advanced && (
        <>
          <div className="page-heading">
            <div>
              <h2>Provider directory</h2>
              <p className="muted-copy">
                Compare up to three candidates. Listing does not imply a partnership or integration.
              </p>
            </div>
          </div>
          <TextField
            id="market-search"
            label="Search providers"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
          />
          <div className="cloud-project-grid">
            {candidates.map((provider) => (
              <Card key={provider} className="cloud-service-detail">
                <h3>{provider}</h3>
                <p>Offers not verified</p>
                {providerPricingPages[provider] && (
                  <a
                    href={providerPricingPages[provider]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View public {provider} pricing (new tab)
                  </a>
                )}
                <Button
                  variant="secondary"
                  aria-pressed={input.provider === provider}
                  onClick={() => change('provider', provider)}
                >
                  Prefer {provider}
                </Button>
                <Button
                  variant="ghost"
                  aria-pressed={compare.includes(provider)}
                  disabled={compare.length === 3 && !compare.includes(provider)}
                  onClick={() =>
                    setCompare((current) => toggleProviderComparison(current, provider))
                  }
                >
                  {compare.includes(provider)
                    ? 'Remove ' + provider + ' from comparison'
                    : 'Compare ' + provider}
                </Button>
              </Card>
            ))}
          </div>
          {!candidates.length && <p>No matching providers.</p>}
          {compare.length > 0 && (
            <Card className="cloud-service-detail">
              <h2>Provider comparison</h2>
              <p className="muted-copy">
                Enter comparable monthly USD supplier costs yourself to preview the markup. These
                are not verified offers; compare the same resource, capacity, billing period and
                region. Taxes, setup, transfer and other fees are excluded unless included in your
                input.
              </p>
              <div className="cloud-project-grid">
                {compare.map((provider) => {
                  const entered = manualCosts[provider] ?? '';
                  const cents = budgetCents(entered);
                  const price = cents === undefined ? undefined : transparentPrice(cents, markup);
                  return (
                    <Card key={provider} className="cloud-service-detail">
                      <h3>{provider}</h3>
                      {providerPricingPages[provider] && (
                        <a
                          href={providerPricingPages[provider]}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View {provider} supplier page (new tab)
                        </a>
                      )}
                      <dl className="cloud-plan-summary">
                        <div>
                          <dt>Verified price & capacity</dt>
                          <dd>Not available</dd>
                        </div>
                        <div>
                          <dt>Region & workload eligibility</dt>
                          <dd>Not verified</dd>
                        </div>
                        <div>
                          <dt>Commercial terms</dt>
                          <dd>Not verified</dd>
                        </div>
                      </dl>
                      <TextField
                        id={'provider-cost-' + provider}
                        label={provider + ' monthly provider cost (USD, your input)'}
                        value={entered}
                        inputMode="decimal"
                        placeholder="Enter amount"
                        onChange={(e) =>
                          setManualCosts((current) => ({ ...current, [provider]: e.target.value }))
                        }
                        error={
                          entered && cents === undefined
                            ? 'Enter a positive USD amount.'
                            : undefined
                        }
                      />
                      {price && (
                        <dl className="cloud-plan-summary">
                          <div>
                            <dt>Provider cost (your input)</dt>
                            <dd>{currency(price.providerCents)}</dd>
                          </div>
                          <div>
                            <dt>Neumae markup ({markup}%)</dt>
                            <dd>{currency(price.feeCents)}</dd>
                          </div>
                          <div>
                            <dt>Estimated monthly total</dt>
                            <dd>{currency(price.totalCents)}</dd>
                          </div>
                        </dl>
                      )}
                      <Button variant="secondary" onClick={() => change('provider', provider)}>
                        Select {provider} preference
                      </Button>
                    </Card>
                  );
                })}
              </div>
              <Button
                variant="ghost"
                onClick={() => {
                  setCompare([]);
                  setManualCosts({});
                }}
              >
                Clear comparison
              </Button>
            </Card>
          )}
        </>
      )}
      <Link className={buttonClass('ghost')} href="/cloud/pricing">
        Explore illustrative pricing
      </Link>
    </div>
  );
}
