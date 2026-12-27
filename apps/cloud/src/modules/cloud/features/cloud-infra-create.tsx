'use client';
import { useState, useRef, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { Alert, Button, Card, Field, Select, TextField, Checkbox, buttonClass } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { useCloudProjects } from './project-preview';
import { InfrastructureUnavailable } from './cloud-infrastructure';
import {
  infraHref,
  infraDetailHref,
  infraTitle,
  initialInfraPlan,
  validInfraIdentity,
  validInfraPlan,
  switchInfraMode,
  infraSummary,
  isCompute,
  isResourcePlan,
  serverPurposes,
  gpuPurposes,
  appPurposes,
  appSources,
  appAccess,
  databaseEngines,
  databaseWorkloads,
  cpuOptions,
  memoryOptions,
  diskOptions,
  operatingSystems,
  accelerators,
  gpuCounts,
  instanceCounts,
  type InfraKind,
  type InfraPlan,
} from '../domain/infra-plans';
import { matchMarketplaceDraft, marketplacePlan } from '../domain/marketplace';
import { resourceFields, isAdditionalKind } from '../domain/infra-resources';
import { providers, regions, validBudget } from '../domain/goals';
import { minimumMarkupPercent } from '../domain/transparent-pricing';
import { MarkupControl } from './markup-control';
import { environments, isEnvironment, type Environment, type Project } from '../domain/projects';

export function CloudInfraCreate({
  kind,
  projectId,
  environment,
  marketplaceToken,
}: {
  kind: InfraKind;
  projectId?: string;
  environment?: string;
  marketplaceToken?: string;
}) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects, saveInfraPlan, marketplaceDraft } = useCloudProjects();
  const handoff = matchMarketplaceDraft(
    marketplaceDraft,
    marketplaceToken,
    projectId,
    environment,
    kind,
  );
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  if (
    (projectId && !projects.some((p) => p.id === projectId)) ||
    (environment && !isEnvironment(environment))
  )
    return <InfrastructureUnavailable />;
  if (marketplaceToken && !handoff)
    return (
      <div className="page-stack">
        <h1>Marketplace selection unavailable</h1>
        <p className="lead">
          The temporary configuration selection has expired or belongs to another project or
          environment.
        </p>
        <Link href="/cloud/marketplace">Return to marketplace</Link>
      </div>
    );
  if (!projects.length)
    return (
      <div className="page-stack">
        <Link className="cloud-back-link" href="/cloud/infrastructure">
          <ArrowLeft size={16} aria-hidden="true" /> Back to infrastructure
        </Link>
        <h1>Create a project first</h1>
        <p className="lead">
          Configuration plans belong to a project and environment. Nothing will be provisioned.
        </p>
        <Link className={buttonClass()} href="/cloud/projects">
          Go to projects
        </Link>
      </div>
    );
  return (
    <InfraWizard
      key={
        state.identityId +
        ':' +
        scope.workspace.id +
        ':' +
        kind +
        ':' +
        (projectId ?? '') +
        ':' +
        (environment ?? '') +
        ':' +
        (marketplaceToken ?? '')
      }
      kind={kind}
      projects={projects}
      initialProject={projectId}
      initialEnvironment={environment}
      saveInfraPlan={saveInfraPlan}
      initialPlan={handoff ? marketplacePlan(handoff) : undefined}
    />
  );
}
function Choice({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="cloud-plan-choices">
      <legend className="cloud-ai-legend">{label}</legend>
      {options.map((item) => (
        <label className="cloud-plan-option" key={item}>
          <input
            type="radio"
            name={name}
            value={item}
            checked={value === item}
            onChange={() => onChange(item)}
          />
          <span>{item}</span>
        </label>
      ))}
    </fieldset>
  );
}
function Preference({
  id,
  label,
  options,
  value,
  onChange,
  suffix = '',
}: {
  id: string;
  label: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
}) {
  return (
    <Field id={id} label={label}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {item}
            {suffix}
          </option>
        ))}
      </Select>
    </Field>
  );
}
function InfraWizard({
  kind,
  projects,
  initialProject,
  initialEnvironment,
  saveInfraPlan,
  initialPlan,
}: {
  kind: InfraKind;
  projects: readonly Project[];
  initialProject?: string;
  initialEnvironment?: string;
  saveInfraPlan: ReturnType<typeof useCloudProjects>['saveInfraPlan'];
  initialPlan?: InfraPlan;
}) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(initialProject ?? '');
  const [env, setEnv] = useState<Environment>(
    initialEnvironment && isEnvironment(initialEnvironment) ? initialEnvironment : 'Production',
  );
  const [plan, setPlan] = useState<InfraPlan>(() => initialPlan ?? initialInfraPlan(kind));
  const [step, setStep] = useState(0);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const project = projects.find((item) => item.id === projectId);
  const steps = ['Requirements', 'Preferences', 'Review'];
  const back = infraHref(undefined, initialProject, initialEnvironment);
  const title = isAdditionalKind(kind)
    ? 'Configure ' + infraTitle(kind).toLowerCase()
    : kind === 'application'
      ? 'Deploy an application'
      : kind === 'database'
        ? 'Create a database'
        : kind === 'gpu'
          ? 'Configure GPU compute'
          : kind === 'bare-metal'
            ? 'Create a bare metal server'
            : 'Create a server';
  function move(next: number) {
    setError(false);
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function common(
    key: 'name' | 'region' | 'budget' | 'provider' | 'markupPreference',
    value: string,
  ) {
    setPlan((current) => ({ ...current, [key]: value }));
  }
  function compute(
    key: 'purpose' | 'cpu' | 'memory' | 'disk' | 'os' | 'accelerator' | 'gpuCount',
    value: string,
  ) {
    setPlan((current) => (isCompute(current) ? { ...current, [key]: value } : current));
  }
  function app(key: 'purpose' | 'source' | 'access' | 'instances', value: string) {
    setPlan((current) => (current.kind === 'application' ? { ...current, [key]: value } : current));
  }
  function db(key: 'engine' | 'workload' | 'storage', value: string) {
    setPlan((current) => (current.kind === 'database' ? { ...current, [key]: value } : current));
  }
  function resource(id: string, value: string) {
    setPlan((current) =>
      isResourcePlan(current)
        ? { ...current, settings: { ...current.settings, [id]: value } }
        : current,
    );
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (step === 0 && (!project || !validInfraIdentity(plan))) {
      setError(true);
      return;
    }
    if (step === 1 && !validInfraPlan(plan)) {
      setError(true);
      return;
    }
    if (step < 2) {
      move(step + 1);
      return;
    }
    if (saved) return;
    const id = saveInfraPlan(projectId, env, plan);
    if (id) {
      setSaved(true);
      router.push(infraDetailHref(projectId, id));
    } else setSaveError(true);
  }
  return (
    <div className="page-stack cloud-infra-page">
      <Link className="cloud-back-link" href={back}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to infrastructure
      </Link>
      <div className="page-heading">
        <div>
          <h1>{title}</h1>
          <p className="lead">{infraTitle(kind)} · Configure what you need.</p>
        </div>
      </div>
      <Alert title="Configuration preview">
        All values are preferences, not available capacity or a provider quote. Saving a plan never
        creates resources or authorizes charges.
      </Alert>
      <ol className="cloud-plan-steps" aria-label="Infrastructure creation steps">
        {steps.map((item, index) => (
          <li
            key={item}
            aria-current={index === step ? 'step' : undefined}
            className={index === step ? 'cloud-plan-current' : ''}
          >
            <span aria-hidden="true">{index < step ? <Check size={14} /> : index + 1}</span>
            {item}
          </li>
        ))}
      </ol>
      <div className="cloud-plan-grid">
        <form className="cloud-plan-form" onSubmit={submit} noValidate>
          {step === 0 && (
            <>
              <h2 ref={heading} tabIndex={-1}>
                What are you building?
              </h2>
              <Field
                id="infra-plan-project"
                label="Project"
                error={error && !project ? 'Choose a project.' : undefined}
              >
                <Select
                  id="infra-plan-project"
                  value={projectId}
                  disabled={!!initialPlan}
                  onChange={(event) => setProjectId(event.target.value)}
                  aria-invalid={error && !project}
                  aria-describedby={error && !project ? 'infra-plan-project-error' : undefined}
                >
                  <option value="">Choose a project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="infra-plan-env" label="Environment">
                <Select
                  id="infra-plan-env"
                  value={env}
                  disabled={!!initialPlan}
                  onChange={(event) => {
                    if (isEnvironment(event.target.value)) setEnv(event.target.value);
                  }}
                >
                  {environments.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </Field>
              <TextField
                label="Service name"
                id="infra-plan-name"
                required
                maxLength={80}
                value={plan.name}
                onChange={(e) => common('name', e.target.value)}
                error={error && !plan.name.trim() ? 'Enter a service name.' : undefined}
              />
              {isResourcePlan(plan) ? (
                <>
                  {resourceFields[plan.kind]
                    .filter((item) => !item.advanced)
                    .map((item) => (
                      <Choice
                        key={item.id}
                        name={'resource-' + item.id}
                        label={item.label}
                        options={item.options}
                        value={plan.settings[item.id]}
                        onChange={(value) => resource(item.id, value)}
                      />
                    ))}
                  <p className="muted-copy">
                    No resource, domain, credentials, connections or data are created or attached.
                  </p>
                </>
              ) : isCompute(plan) ? (
                <Choice
                  label="What will you use it for?"
                  name="infra-purpose"
                  options={plan.kind === 'gpu' ? gpuPurposes : serverPurposes}
                  value={plan.purpose}
                  onChange={(v) => compute('purpose', v)}
                />
              ) : plan.kind === 'application' ? (
                <>
                  <Choice
                    label="Application type"
                    name="app-purpose"
                    options={appPurposes}
                    value={plan.purpose}
                    onChange={(v) => app('purpose', v)}
                  />
                  <Choice
                    label="Application source"
                    name="app-source"
                    options={appSources}
                    value={plan.source}
                    onChange={(v) => app('source', v)}
                  />
                  <Choice
                    label="Access preference"
                    name="app-access"
                    options={appAccess}
                    value={plan.access}
                    onChange={(v) => app('access', v)}
                  />
                  <p className="muted-copy">
                    No repository, image, domain, credential or code is connected.
                  </p>
                </>
              ) : plan.kind === 'database' ? (
                <>
                  <Choice
                    label="Database engine preference"
                    name="database-engine"
                    options={databaseEngines}
                    value={plan.engine}
                    onChange={(v) => db('engine', v)}
                  />
                  <Choice
                    label="Workload"
                    name="database-workload"
                    options={databaseWorkloads}
                    value={plan.workload}
                    onChange={(v) => db('workload', v)}
                  />
                  <label className="cloud-plan-option">
                    <Checkbox
                      checked={plan.backups}
                      onChange={(event) =>
                        setPlan((current) =>
                          current.kind === 'database'
                            ? { ...current, backups: event.target.checked }
                            : current,
                        )
                      }
                    />{' '}
                    <span>Request automatic backups</span>
                  </label>
                  <p className="muted-copy">
                    Actual engines, backup retention and storage require a verified provider
                    capability.
                  </p>
                </>
              ) : null}
            </>
          )}
          {step === 1 && (
            <>
              <h2 ref={heading} tabIndex={-1}>
                Configure your preferences
              </h2>
              <div className="cloud-project-tabs" role="group" aria-label="Configuration mode">
                {(['Simple', 'Advanced'] as const).map((mode) => (
                  <Button
                    type="button"
                    key={mode}
                    variant={plan.mode === mode ? 'secondary' : 'ghost'}
                    aria-pressed={plan.mode === mode}
                    onClick={() => setPlan((current) => switchInfraMode(current, mode))}
                  >
                    {mode}
                  </Button>
                ))}
              </div>
              {plan.mode === 'Simple' ? (
                <p className="muted-copy">
                  Neumae will recommend compatible infrastructure when the catalog and pricing
                  services are connected.
                </p>
              ) : (
                <>
                  <Preference
                    id="infra-provider"
                    label="Provider preference"
                    options={providers}
                    value={plan.provider}
                    onChange={(v) => common('provider', v)}
                  />
                  {isResourcePlan(plan) ? (
                    <>
                      {resourceFields[plan.kind]
                        .filter((item) => item.advanced)
                        .map((item) => (
                          <Preference
                            key={item.id}
                            id={'resource-' + item.id}
                            label={item.label}
                            options={item.options}
                            value={plan.settings[item.id]}
                            onChange={(value) => resource(item.id, value)}
                          />
                        ))}
                    </>
                  ) : isCompute(plan) ? (
                    <>
                      <Preference
                        id="infra-cpu"
                        label="CPU cores preference"
                        options={cpuOptions}
                        value={plan.cpu}
                        onChange={(v) => compute('cpu', v)}
                        suffix=" cores"
                      />
                      <Preference
                        id="infra-memory"
                        label="Memory preference"
                        options={memoryOptions}
                        value={plan.memory}
                        onChange={(v) => compute('memory', v)}
                        suffix=" GB"
                      />
                      <Preference
                        id="infra-disk"
                        label="Disk preference"
                        options={diskOptions}
                        value={plan.disk}
                        onChange={(v) => compute('disk', v)}
                        suffix=" GB"
                      />
                      <Preference
                        id="infra-os"
                        label="Operating system preference"
                        options={operatingSystems}
                        value={plan.os}
                        onChange={(v) => compute('os', v)}
                      />
                      {plan.kind === 'gpu' && (
                        <>
                          <Preference
                            id="infra-accelerator"
                            label="Accelerator preference"
                            options={accelerators}
                            value={plan.accelerator}
                            onChange={(v) => compute('accelerator', v)}
                          />
                          <Preference
                            id="infra-gpu-count"
                            label="GPU count preference"
                            options={gpuCounts}
                            value={plan.gpuCount}
                            onChange={(v) => compute('gpuCount', v)}
                          />
                        </>
                      )}
                    </>
                  ) : plan.kind === 'application' ? (
                    <Preference
                      id="infra-instances"
                      label="Instance count preference"
                      options={instanceCounts}
                      value={plan.instances}
                      onChange={(v) => app('instances', v)}
                    />
                  ) : plan.kind === 'database' ? (
                    <Preference
                      id="infra-storage"
                      label="Storage preference"
                      options={diskOptions}
                      value={plan.storage}
                      onChange={(v) => db('storage', v)}
                      suffix=" GB"
                    />
                  ) : null}
                </>
              )}
              <Preference
                id="infra-region"
                label="Region preference"
                options={regions}
                value={plan.region}
                onChange={(v) => common('region', v)}
              />
              <MarkupControl
                id="infra-markup"
                value={plan.markupPreference ?? minimumMarkupPercent}
                onChange={(value) => common('markupPreference', value)}
              />
              <TextField
                id="infra-budget"
                label="Maximum monthly budget (USD)"
                inputMode="decimal"
                required
                placeholder="20.00"
                value={plan.budget}
                onChange={(e) => common('budget', e.target.value)}
                error={
                  error && !validBudget(plan.budget)
                    ? 'Enter a positive USD amount with at most two decimal places.'
                    : undefined
                }
                hint="Preference only, not an enforced cap or authorization to charge."
              />
            </>
          )}
          {step === 2 && (
            <>
              <h2 ref={heading} tabIndex={-1}>
                Review your configuration
              </h2>
              <Card className="cloud-plan-review">
                <h3>Infrastructure recommendation</h3>
                <dl className="cloud-plan-summary">
                  <div>
                    <dt>Selected provider</dt>
                    <dd>Not selected</dd>
                  </div>
                  <div>
                    <dt>Capacity</dt>
                    <dd>Not verified</dd>
                  </div>
                  <div>
                    <dt>Estimated cost</dt>
                    <dd>Quote unavailable</dd>
                  </div>
                  <div>
                    <dt>Authorized charges</dt>
                    <dd>None</dd>
                  </div>
                </dl>
              </Card>
              <Alert title="Provisioning is not connected">
                Save this temporary configuration plan; no actual infrastructure, connection, or
                charge will be created.
              </Alert>
              {saveError && (
                <Alert tone="danger" title="Unable to save plan" announce>
                  Check your project and configuration.
                </Alert>
              )}
            </>
          )}
          <div className="cloud-plan-actions">
            {step > 0 ? (
              <Button type="button" variant="secondary" onClick={() => move(step - 1)}>
                Back
              </Button>
            ) : (
              <Link className={buttonClass('secondary')} href={back}>
                Cancel
              </Link>
            )}
            <Button type="submit" disabled={saved}>
              {step === 2
                ? 'Save infrastructure plan'
                : step === 1
                  ? 'Review configuration'
                  : 'Continue'}
            </Button>
          </div>
        </form>
        <Card className="cloud-plan-sidebar">
          <h2>Your plan</h2>
          <dl className="cloud-plan-summary">
            <div>
              <dt>Project</dt>
              <dd>{project?.name ?? 'Not selected'}</dd>
            </div>
            <div>
              <dt>Environment</dt>
              <dd>{env}</dd>
            </div>
            <div>
              <dt>Name</dt>
              <dd>{plan.name.trim() || 'Not set'}</dd>
            </div>
            {infraSummary(plan).map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="muted-copy">Configuration only, not a resource or quote.</p>
        </Card>
      </div>
    </div>
  );
}
