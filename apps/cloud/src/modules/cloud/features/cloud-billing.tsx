'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Progress,
  Select,
  TextField,
  buttonClass,
} from '@neumae/ui';
import {
  OperationsScope,
  type OperationsContext,
  type OperationsSelection,
} from './operations-scope';
import { useCloudProjects } from './project-preview';
import { currency } from '../domain/cost-planner';
import { validBudget } from '../domain/goals';
import { budgetThresholds, type BudgetThreshold, type Project } from '../domain/projects';
import {
  billingPeriods,
  exampleBillingTotal,
  exampleBudgetStatus,
  exampleUsageLines,
  isBudgetThreshold,
  totalProjectBudgets,
  usageCategories,
  type BillingPeriod,
  type UsageCategory,
} from '../domain/billing-preview';
import { operationsHref, scopedServices } from '../domain/observability';

const tabs = ['Overview', 'Usage', 'Budgets', 'Invoices'] as const;
type Tab = (typeof tabs)[number];
export function CloudBilling(context: OperationsContext) {
  return (
    <OperationsScope context={context} name="billing">
      {(selection) => (
        <Billing
          key={[selection.projectId, selection.environment, selection.serviceId].join(':')}
          selection={selection}
        />
      )}
    </OperationsScope>
  );
}
function Billing({ selection }: { selection: OperationsSelection }) {
  const [tab, setTab] = useState<Tab>('Overview');
  const [example, setExample] = useState(false);
  const project = selection.projects.find((p) => p.id === selection.projectId);
  const projects = selection.projects.filter(
    (p) => !p.example && (!selection.projectId || p.id === selection.projectId),
  );
  const services = scopedServices(projects, selection.projectId, selection.environment).filter(
    ({ service }) => !selection.serviceId || service.id === selection.serviceId,
  );
  return (
    <div className="page-stack">
      <div className="cloud-ai-project-actions">
        <Button
          variant="secondary"
          onClick={() => {
            setExample((e) => !e);
            setTab('Overview');
          }}
        >
          {example ? 'Return to workspace billing' : 'Explore example billing'}
        </Button>
      </div>
      <Alert title={example ? 'Fictional billing example' : 'Billing is not connected'}>
        {example
          ? 'All sample usage, invoice lines and budget comparisons are fictional, unrelated to your selected projects and not payable.'
          : 'No live metering, charges, invoices, payment methods or balance are connected. Saved budget preferences do not limit or authorize spending.'}
      </Alert>
      <div className="cloud-project-tabs" role="group" aria-label="Billing view">
        {tabs.map((item) => (
          <Button
            key={item}
            variant={tab === item ? 'secondary' : 'ghost'}
            aria-pressed={tab === item}
            onClick={() => setTab(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      {example ? (
        <ExampleBilling view={tab} />
      ) : tab === 'Overview' ? (
        <>
          <dl className="cloud-project-metrics">
            <div>
              <dt>Actual usage</dt>
              <dd>Unavailable</dd>
            </div>
            <div>
              <dt>Current charges</dt>
              <dd>Unavailable</dd>
            </div>
            <div>
              <dt>Available balance</dt>
              <dd>Unavailable</dd>
            </div>
            <div>
              <dt>Selected project budgets</dt>
              <dd>{projects.length ? currency(totalProjectBudgets(projects)) : 'Not set'}</dd>
            </div>
          </dl>
          <Card className="cloud-service-detail">
            <h2>Budget preferences</h2>
            <p>
              {projects.length
                ? 'Review and update monthly project-wide budget preferences. This is not a workspace cap.'
                : 'Create a project to define a monthly budget preference.'}
            </p>
            <Button variant="secondary" onClick={() => setTab('Budgets')}>
              Review budgets
            </Button>
          </Card>
          <Link
            href={operationsHref(
              'pricing',
              selection.projectId || undefined,
              selection.environment,
              selection.serviceId || undefined,
            )}
            className={buttonClass('secondary')}
          >
            Explore pricing
          </Link>
        </>
      ) : tab === 'Usage' ? (
        <>
          <Card className="cloud-service-detail">
            <h2>Usage unavailable</h2>
            <p className="muted-copy">
              No billable usage events exist in this preview. Live usage requires authorized
              metering and reconciliation.
            </p>
          </Card>
          {services.length ? (
            <section className="cloud-projects-panel">
              <h2>Planned services in this environment</h2>
              <ul className="cloud-ops-list">
                {services.map(({ project: p, service }) => (
                  <li key={p.id + ':' + service.id}>
                    <strong>{service.name}</strong>
                    <span>{p.name}</span>
                    <span>Usage unavailable</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <EmptyState
              title="No planned services in this environment"
              description="Select another environment or create a service plan."
            />
          )}
        </>
      ) : tab === 'Budgets' ? (
        <>
          <Alert title="Project-wide preferences">
            Budgets apply to all environments in the project, not the selected environment or
            service. Alerts and hard limits are not active.
          </Alert>
          {project && !project.example ? (
            <BudgetForm key={project.id} project={project} />
          ) : projects.length ? (
            <div className="cloud-project-grid">
              {projects.map((p) => (
                <BudgetForm key={p.id} project={p} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No project budget preferences"
              description="Choose or create a non-example project."
              action={
                <Link className={buttonClass('secondary')} href="/cloud/projects">
                  View projects
                </Link>
              }
            />
          )}
        </>
      ) : (
        <Card className="cloud-service-detail">
          <h2>Invoices unavailable</h2>
          <p className="muted-copy">
            No invoice or payment record is connected. Actual invoices will require verified billed
            usage, applicable taxes, adjustments and authorized account access.
          </p>
        </Card>
      )}
    </div>
  );
}
function BudgetForm({ project }: { project: Project }) {
  const { saveBudgetPreference } = useCloudProjects();
  const [budget, setBudget] = useState(project.budget);
  const [threshold, setThreshold] = useState<BudgetThreshold>(project.budgetAlertThreshold ?? '80');
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  function submit(e: FormEvent) {
    e.preventDefault();
    setStatus(saveBudgetPreference(project.id, budget, threshold) ? 'saved' : 'error');
  }
  return (
    <Card className="cloud-service-detail">
      <h2>{project.name}</h2>
      <form className="cloud-plan-form" onSubmit={submit} noValidate>
        <TextField
          id={'budget-' + project.id}
          label="Monthly project budget (USD)"
          inputMode="decimal"
          value={budget}
          onChange={(e) => {
            setBudget(e.target.value);
            setStatus('idle');
          }}
          error={
            !validBudget(budget)
              ? 'Enter a positive USD amount with up to two decimals.'
              : undefined
          }
        />
        <Field id={'threshold-' + project.id} label="Budget alert threshold preference">
          <Select
            id={'threshold-' + project.id}
            value={threshold}
            onChange={(e) => {
              if (isBudgetThreshold(e.target.value)) {
                setThreshold(e.target.value);
                setStatus('idle');
              }
            }}
          >
            {budgetThresholds.map((v) => (
              <option key={v} value={v}>
                {v}% of budget
              </option>
            ))}
          </Select>
        </Field>
        <p className="muted-copy">
          A saved preference only. No funds are reserved, no limit is enforced and no alert will be
          sent.
        </p>
        <Button type="submit" disabled={!validBudget(budget)}>
          Save budget preference
        </Button>
        {status === 'saved' && (
          <p role="status">Budget preference saved for this preview session.</p>
        )}
        {status === 'error' && (
          <Alert title="Unable to save budget" tone="danger" announce>
            Review the selected project and amount.
          </Alert>
        )}
      </form>
    </Card>
  );
}
function ExampleBilling({ view }: { view: Tab }) {
  const [period, setPeriod] = useState<BillingPeriod>('Example current month');
  const [category, setCategory] = useState<UsageCategory>('All');
  const [threshold, setThreshold] = useState<BudgetThreshold>('80');
  const [invoice, setInvoice] = useState(false);
  const lines = exampleUsageLines(period, category);
  const total = exampleBillingTotal(period);
  const sample = exampleBudgetStatus(period, threshold);
  return (
    <div className="page-stack">
      <Field id="example-billing-period" label="Example billing period">
        <Select
          id="example-billing-period"
          value={period}
          onChange={(e) => {
            const value = e.target.value;
            if (billingPeriods.some((p) => p === value)) {
              setPeriod(value as BillingPeriod);
              setInvoice(false);
            }
          }}
        >
          {billingPeriods.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
      </Field>
      {view === 'Overview' ? (
        <>
          <dl className="cloud-project-metrics">
            <div>
              <dt>Example period usage charges</dt>
              <dd>{currency(total)}</dd>
            </div>
            <div>
              <dt>Example budget</dt>
              <dd>{currency(sample.budget)}</dd>
            </div>
            <div>
              <dt>Example status</dt>
              <dd>{sample.overBudget ? 'Above budget' : 'Within budget'}</dd>
            </div>
          </dl>
          <Card className="cloud-service-detail">
            <h2>Example charges by category</h2>
            {usageCategories
              .filter((c) => c !== 'All')
              .map((c) => {
                const cost = exampleUsageLines(period, c).reduce(
                  (sum, line) => sum + line.cents,
                  0,
                );
                return (
                  <div key={c}>
                    <p>
                      <strong>{c}</strong> · {currency(cost)}
                    </p>
                    <Progress value={(cost * 100) / total} label={c + ' share of example total'} />
                  </div>
                );
              })}
          </Card>
        </>
      ) : view === 'Usage' ? (
        <Card className="cloud-service-detail">
          <h2>Example usage breakdown</h2>
          <Field id="example-usage-category" label="Usage category">
            <Select
              id="example-usage-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as UsageCategory)}
            >
              {usageCategories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <UsageRows lines={lines} />
          <p>
            <strong>Filtered subtotal:</strong>{' '}
            {currency(lines.reduce((sum, l) => sum + l.cents, 0))}
          </p>
          <p>
            <strong>Full period example total:</strong> {currency(total)}
          </p>
          <p className="muted-copy">
            Fictional USD rate, quantity and line amount. No actual billable usage.
          </p>
        </Card>
      ) : view === 'Budgets' ? (
        <Card className="cloud-service-detail">
          <h2>Example budget alert</h2>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Example budget</dt>
              <dd>{currency(sample.budget)}</dd>
            </div>
            <div>
              <dt>Example charges</dt>
              <dd>{currency(sample.spend)}</dd>
            </div>
            <div>
              <dt>Budget used</dt>
              <dd>{sample.percentage}%</dd>
            </div>
          </dl>
          <Progress value={sample.percentage} label="Example budget used" />
          <Field id="example-alert-threshold" label="Example alert threshold">
            <Select
              id="example-alert-threshold"
              value={threshold}
              onChange={(e) => {
                if (isBudgetThreshold(e.target.value)) setThreshold(e.target.value);
              }}
            >
              {budgetThresholds.map((t) => (
                <option key={t} value={t}>
                  {t}%
                </option>
              ))}
            </Select>
          </Field>
          <Alert
            title={
              sample.thresholdReached
                ? 'Example threshold reached'
                : 'Example threshold not reached'
            }
          >
            This illustrates a budget warning, not an active alert or enforced budget limit.
          </Alert>
        </Card>
      ) : (
        <Card className="cloud-service-detail">
          <h2>Example invoice — not payable</h2>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Period</dt>
              <dd>{period}</dd>
            </div>
            <div>
              <dt>Example subtotal</dt>
              <dd>{currency(total)}</dd>
            </div>
            <div>
              <dt>Taxes and adjustments</dt>
              <dd>Not calculated</dd>
            </div>
            <div>
              <dt>Payable amount</dt>
              <dd>Not applicable</dd>
            </div>
          </dl>
          <Button variant="secondary" aria-expanded={invoice} onClick={() => setInvoice((i) => !i)}>
            {invoice ? 'Hide example line items' : 'Inspect example line items'}
          </Button>
          {invoice && <UsageRows lines={exampleUsageLines(period)} />}
          <p className="muted-copy">
            There is no invoice number, payment record or payable obligation.
          </p>
        </Card>
      )}
    </div>
  );
}
function UsageRows({ lines }: { lines: ReturnType<typeof exampleUsageLines> }) {
  return (
    <ul className="cloud-ops-list">
      {lines.map((line) => (
        <li key={line.id}>
          <strong>{line.service}</strong>
          <span>
            {line.quantity} {line.unit} × {currency(line.rateCents)}
          </span>
          <span>{currency(line.cents)}</span>
        </li>
      ))}
    </ul>
  );
}
