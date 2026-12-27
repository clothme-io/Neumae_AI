'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Card, Field, Select, TextField, EmptyState, buttonClass } from '@neumae/ui';
import {
  OperationsScope,
  type OperationsContext,
  type OperationsSelection,
} from './operations-scope';
import {
  compareCostExamples,
  budgetCents,
  currency,
  defaultCostInputs,
  sizes,
  validCostInputs,
  workloads,
  smallInteger,
  type CostInputs,
  type CostExample,
  type Workload,
} from '../domain/cost-planner';
import { providers, regions, validBudget } from '../domain/goals';
import { infraHref } from '../domain/infra-plans';
import {
  minimumMarkupPercent,
  markupBasisPoints,
  transparentPrice,
} from '../domain/transparent-pricing';
import { MarkupControl } from './markup-control';
import { operationsHref } from '../domain/observability';

export function CloudPricing(context: OperationsContext) {
  return (
    <OperationsScope context={context} name="pricing">
      {(selection) => (
        <Pricing
          key={[selection.projectId, selection.environment, selection.serviceId].join(':')}
          selection={selection}
        />
      )}
    </OperationsScope>
  );
}
function initialInputs(selection: OperationsSelection): CostInputs {
  const project = selection.projects.find((p) => p.id === selection.projectId);
  const service = project?.services.find(
    (s) => s.id === selection.serviceId && s.environment === selection.environment,
  );
  const kind = service?.infraPlan?.kind;
  const goal = service?.goal;
  const workload: Workload =
    kind === 'gpu' || goal === 'train' || goal === 'serve'
      ? 'AI training or inference'
      : ['storage', 'volume', 'database', 'backups'].some((g) => g === goal)
        ? 'Database or storage'
        : ['cache', 'messaging'].some((g) => g === goal)
          ? 'Cache or messaging'
          : 'Website or application';
  return {
    ...defaultCostInputs,
    workload,
    budget:
      service?.infraPlan?.budget ??
      (goal !== 'train' ? service?.draft?.budget : undefined) ??
      project?.budget ??
      defaultCostInputs.budget,
    region: service?.infraPlan?.region ?? service?.draft?.region ?? defaultCostInputs.region,
  };
}
function Pricing({ selection }: { selection: OperationsSelection }) {
  const [input, setInput] = useState(() => initialInputs(selection));
  const [advanced, setAdvanced] = useState(false);
  const [example, setExample] = useState(false);
  const [markup, setMarkup] = useState(minimumMarkupPercent);
  const valid = validCostInputs(input) && markupBasisPoints(markup) !== undefined;
  const results = example && valid ? compareCostExamples(input) : [];
  function change<K extends keyof CostInputs>(key: K, value: CostInputs[K]) {
    setInput((current) => ({ ...current, [key]: value }));
  }
  function mode(value: boolean) {
    if (!value)
      setInput((current) => ({
        ...current,
        hours: defaultCostInputs.hours,
        storage: defaultCostInputs.storage,
        egress: defaultCostInputs.egress,
        provider: defaultCostInputs.provider,
      }));
    setAdvanced(value);
  }
  return (
    <div className="page-stack">
      <Alert title="Provider quotes unavailable">
        Live offers, availability, region eligibility and current prices are not connected. Your
        budget is a preference, not a spending limit or purchase authorization.
      </Alert>
      <div className="cloud-plan-grid">
        <Card className="cloud-service-detail">
          <h2>Your requirements</h2>
          <div className="cloud-project-tabs" role="group" aria-label="Pricing configuration">
            <Button
              variant={!advanced ? 'secondary' : 'ghost'}
              aria-pressed={!advanced}
              onClick={() => mode(false)}
            >
              Simple
            </Button>
            <Button
              variant={advanced ? 'secondary' : 'ghost'}
              aria-pressed={advanced}
              onClick={() => mode(true)}
            >
              Advanced
            </Button>
          </div>
          <Field id="price-workload" label="What would you like to run?">
            <Select
              id="price-workload"
              value={input.workload}
              onChange={(e) => change('workload', e.target.value as CostInputs['workload'])}
            >
              {workloads.map((w) => (
                <option key={w}>{w}</option>
              ))}
            </Select>
          </Field>
          <Field id="price-size" label="Workload size">
            <Select
              id="price-size"
              value={input.size}
              onChange={(e) => change('size', e.target.value as CostInputs['size'])}
            >
              {sizes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field id="price-region" label="Region preference">
            <Select
              id="price-region"
              value={input.region}
              onChange={(e) => change('region', e.target.value)}
            >
              {regions.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <TextField
            id="price-budget"
            label="Monthly budget preference (USD)"
            inputMode="decimal"
            value={input.budget}
            onChange={(e) => change('budget', e.target.value)}
            error={
              !validBudget(input.budget)
                ? 'Enter a positive USD amount with up to two decimal places.'
                : undefined
            }
          />
          {advanced && (
            <>
              <Field id="price-provider" label="Provider preference">
                <Select
                  id="price-provider"
                  value={input.provider}
                  onChange={(e) => change('provider', e.target.value)}
                >
                  {providers.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </Select>
              </Field>
              <TextField
                id="price-hours"
                label="Monthly compute hours"
                inputMode="numeric"
                value={input.hours}
                onChange={(e) => change('hours', e.target.value)}
                error={
                  !smallInteger(input.hours, 730, 1)
                    ? 'Enter a whole number from 1 to 730.'
                    : undefined
                }
              />
              <TextField
                id="price-storage"
                label="Allocated storage (GB)"
                inputMode="numeric"
                value={input.storage}
                onChange={(e) => change('storage', e.target.value)}
                error={
                  !smallInteger(input.storage, 100000)
                    ? 'Enter a whole number from 0 to 100,000.'
                    : undefined
                }
              />
              <TextField
                id="price-egress"
                label="Outbound transfer (GB/month)"
                inputMode="numeric"
                value={input.egress}
                onChange={(e) => change('egress', e.target.value)}
                error={
                  !smallInteger(input.egress, 100000)
                    ? 'Enter a whole number from 0 to 100,000.'
                    : undefined
                }
              />
            </>
          )}
          <MarkupControl id="price-markup" value={markup} onChange={setMarkup} />
          <Button variant="secondary" onClick={() => setExample((v) => !v)}>
            {example ? 'Hide illustrative comparison' : 'Explore illustrative comparison'}
          </Button>
        </Card>
        <Card className="cloud-service-detail">
          <h2>Estimate assumptions</h2>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Workload</dt>
              <dd>
                {input.workload} · {input.size}
              </dd>
            </div>
            <div>
              <dt>Compute</dt>
              <dd>{input.hours || '—'} hours/month</dd>
            </div>
            <div>
              <dt>Allocated storage</dt>
              <dd>{input.storage || '—'} GB/month</dd>
            </div>
            <div>
              <dt>Outbound transfer</dt>
              <dd>{input.egress || '—'} GB/month</dd>
            </div>
            <div>
              <dt>Provider preference</dt>
              <dd>{input.provider}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>USD</dd>
            </div>
            <div>
              <dt>Actual quote</dt>
              <dd>Unavailable</dd>
            </div>
            <div>
              <dt>Authorized charges</dt>
              <dd>None</dd>
            </div>
          </dl>
          <Link
            className={buttonClass('secondary')}
            href={operationsHref(
              'marketplace',
              selection.projectId || undefined,
              selection.environment,
            )}
          >
            Compare provider costs
          </Link>
          <Link
            className={buttonClass('secondary')}
            href={infraHref(undefined, selection.projectId || undefined, selection.environment)}
          >
            Browse infrastructure plans
          </Link>
        </Card>
      </div>
      {example && (
        <section className="page-stack" aria-label="Illustrative comparison">
          <Alert title="Fictional rates — not provider offers">
            These arbitrary examples explain hourly and monthly billing. They are not prices from
            Hetzner, Hostinger or any other provider, and do not establish capability, availability
            or savings. Taxes and other unknown charges are excluded. No live recommendation or
            quote is issued.
          </Alert>
          {!valid ? (
            <EmptyState
              title="Check your requirements"
              description="Enter valid usage quantities and a positive budget to compare examples."
            />
          ) : (
            <>
              <h2>Illustrative options</h2>
              {results.every(
                (result) =>
                  transparentPrice(result.monthlyCents, markup)!.totalCents +
                    transparentPrice(result.setupCents, markup)!.totalCents >
                  budgetCents(input.budget)!,
              ) && (
                <Alert title="No example fits your first-month budget">
                  Reduce your illustrative workload or increase your budget preference. No actual
                  provider recommendation is available.
                </Alert>
              )}
              <div className="cloud-project-grid">
                {results.map((result) => (
                  <ExamplePrice
                    key={result.title}
                    result={result}
                    markup={markup}
                    budget={budgetCents(input.budget)!}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
function ExamplePrice({
  result,
  markup,
  budget,
}: {
  result: CostExample;
  markup: string;
  budget: number;
}) {
  const monthly = transparentPrice(result.monthlyCents, markup)!;
  const setup = transparentPrice(result.setupCents, markup)!;
  const firstMonth = monthly.totalCents + setup.totalCents;
  return (
    <Card className="cloud-service-detail">
      <h3>{result.title}</h3>
      <p className="muted-copy">{result.description}</p>
      <dl className="cloud-plan-summary">
        <div>
          <dt>First month (example)</dt>
          <dd>{currency(firstMonth)}</dd>
        </div>
        <div>
          <dt>Recurring (estimated)</dt>
          <dd>{currency(monthly.totalCents)}/month</dd>
        </div>
        <div>
          <dt>One-time setup</dt>
          <dd>{currency(setup.totalCents)}</dd>
        </div>
        <div>
          <dt>Illustrative provider cost (monthly)</dt>
          <dd>{currency(monthly.providerCents)}</dd>
        </div>
        <div>
          <dt>Neumae markup ({markup}%)</dt>
          <dd>{currency(monthly.feeCents)}/month</dd>
        </div>
        <div>
          <dt>Provider setup cost</dt>
          <dd>{currency(setup.providerCents)}</dd>
        </div>
        <div>
          <dt>Neumae setup markup</dt>
          <dd>{currency(setup.feeCents)}</dd>
        </div>
        <div>
          <dt>Actual provider quote</dt>
          <dd>Unavailable</dd>
        </div>
        <div>
          <dt>Billing basis</dt>
          <dd>Fictional USD only</dd>
        </div>
        <div>
          <dt>Budget comparison</dt>
          <dd>{firstMonth <= budget ? 'Within first-month budget' : 'Above first-month budget'}</dd>
        </div>
      </dl>
      <h4>Example cost breakdown</h4>
      <ul className="cloud-ops-list">
        {result.lines.map((line) => (
          <li key={line.label}>
            <strong>{line.label}</strong>
            <span>
              {line.quantity} × {currency(line.rateCents)}
            </span>
            <span>{currency(line.cents)}</span>
          </li>
        ))}
      </ul>
      <p className="muted-copy">
        {result.commitment}. Allocated storage and transfer may have separate charges. Actual
        stop/delete behavior depends on verified terms.
      </p>
    </Card>
  );
}
