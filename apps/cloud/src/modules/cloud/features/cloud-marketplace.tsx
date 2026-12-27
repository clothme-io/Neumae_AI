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
  toggleProviderComparison,
  validMarketplaceRequirements,
  type MarketplaceRequirements,
  type ProviderCandidate,
} from '../domain/marketplace';
import { infrastructureCatalog, infraHref, isInfraKind } from '../domain/infra-plans';
import { providers, regions } from '../domain/goals';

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
  const candidates = filterProviderCandidates(search);
  function change<K extends keyof MarketplaceRequirements>(
    key: K,
    value: MarketplaceRequirements[K],
  ) {
    setInput((current) => ({ ...current, [key]: value }));
    setError(false);
  }
  function continuePlan() {
    if (!project || project.example) return;
    const token = prepareMarketplacePlan(project.id, selection.environment, input);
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
            disabled={!project || project.example || !validMarketplaceRequirements(input)}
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
              <div className="cloud-project-grid">
                {compare.map((provider) => (
                  <div key={provider}>
                    <h3>{provider}</h3>
                    <dl>
                      <dt>Price & capacity</dt>
                      <dd>Not verified</dd>
                      <dt>Region & workload eligibility</dt>
                      <dd>Not verified</dd>
                      <dt>Commercial terms</dt>
                      <dd>Not verified</dd>
                    </dl>
                  </div>
                ))}
              </div>
              <Button variant="ghost" onClick={() => setCompare([])}>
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
