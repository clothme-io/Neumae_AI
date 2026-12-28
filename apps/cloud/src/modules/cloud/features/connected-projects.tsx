'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Card, Field, Select, TextField } from '@neumae/ui';
import type {
  CloudProjectDetail,
  CloudProjectRecord,
  CloudProjectCreate,
  CloudProjectUpdate,
  CloudServicePlanCreate,
  CloudProviderCatalog,
  CloudPricingPolicy,
  CloudTemplateVersion,
} from '@neumae/contracts';
import {
  budgetDollars,
  budgetMinor,
  type ConnectedCloudRepository,
} from '../application/connected-cloud-repository';

const projectKinds: Record<CloudProjectCreate['kind'], string> = {
  empty: 'Empty project',
  'ai-application': 'AI application',
  'web-application': 'Web application',
  'living-model': 'Private Living Model',
};
const serviceKinds = [
  'app',
  'train',
  'serve',
  'database',
  'storage',
  'cache',
  'monitor',
  'server',
  'virtual',
  'gpu',
  'bare-metal',
  'volume',
  'messaging',
  'network',
  'dns',
  'load-balancer',
  'backups',
] as const;
const providers = [
  'recommend',
  'hetzner',
  'digitalocean',
  'runpod',
  'ovhcloud',
  'vultr',
  'hostinger',
  'other',
] as const;
const regions = ['recommend', 'canada', 'united-states', 'europe'] as const;
function message(error: unknown) {
  return error instanceof Error ? error.message : 'The operation could not be completed.';
}
function useRequestId() {
  const pending = useRef<{ key: string; id: string } | null>(null);
  function get(input: unknown) {
    const key = JSON.stringify(input);
    if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
    return pending.current.id;
  }
  return {
    get,
    clear: () => {
      pending.current = null;
    },
  };
}

export function ConnectedProjectDirectory({
  repository,
  canWrite,
}: {
  repository: ConnectedCloudRepository;
  canWrite: boolean;
}) {
  const [projects, setProjects] = useState<CloudProjectRecord[] | null>(null);
  const [selected, setSelected] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CloudProjectCreate['kind']>('empty');
  const [budget, setBudget] = useState('');
  const [busy, setBusy] = useState(false);
  const requestId = useRequestId();
  useEffect(() => {
    const controller = new AbortController();
    void repository
      .list(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) {
          setProjects(rows);
          setLoadError('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setLoadError(message(e));
      });
    return () => controller.abort();
  }, [repository, attempt]);
  async function create(e: FormEvent) {
    e.preventDefault();
    if (busy || !canWrite) return;
    setBusy(true);
    setError('');
    try {
      const input = {
        name: name.trim(),
        kind,
        budget_usd_minor: budgetMinor(budget),
        budget_threshold: '80',
      } as const;
      const result = await repository.create({
        ...input,
        request_id: requestId.get(input),
      });
      requestId.clear();
      setName('');
      setBudget('');
      setSelected(result.project.id);
      setAttempt((v) => v + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-stack cloud-project-page">
      <Alert title="Planning only">
        Saved projects and service plans are persisted in your workspace. No infrastructure is
        provisioned or charged.
      </Alert>
      <div className="page-heading">
        <h2>Projects</h2>
        <Button variant="secondary" onClick={() => setAttempt((v) => v + 1)}>
          Refresh
        </Button>
      </div>
      {loadError ? (
        <Alert tone="danger" title={loadError} announce />
      ) : projects === null ? (
        <p role="status">Loading projects…</p>
      ) : projects.length === 0 ? (
        <Card>
          <p>No projects yet.</p>
        </Card>
      ) : (
        <div className="page-stack">
          {projects.map((p) => (
            <Card key={p.id}>
              <div className="page-heading">
                <div>
                  <h3>{p.name}</h3>
                  <p>
                    {projectKinds[p.kind]} ·{' '}
                    {p.budget_usd_minor
                      ? 'USD ' + budgetDollars(p.budget_usd_minor) + ' monthly budget'
                      : 'No budget set'}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setSelected(p.id)}>
                  Open project
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {canWrite && (
        <Card>
          <h3>Create a project</h3>
          <form className="onboard-form" onSubmit={create}>
            <TextField
              id="connected-project-name"
              label="Project name"
              value={name}
              required
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
            <Field id="connected-project-kind" label="Project type">
              <Select
                id="connected-project-kind"
                value={kind}
                onChange={(e) => {
                  const value = e.target.value;
                  if (Object.hasOwn(projectKinds, value))
                    setKind(value as CloudProjectCreate['kind']);
                }}
              >
                {Object.entries(projectKinds).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <TextField
              id="connected-project-budget"
              label="Monthly budget (USD, optional)"
              inputMode="decimal"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
            <Button disabled={busy} type="submit">
              {busy ? 'Saving…' : 'Create project'}
            </Button>
            {error && <Alert tone="danger" title={error} announce />}
          </form>
        </Card>
      )}
      {selected && (
        <ConnectedProjectDetail
          key={selected}
          id={selected}
          repository={repository}
          canWrite={canWrite}
          onClose={() => setSelected('')}
          onSaved={() => setAttempt((v) => v + 1)}
        />
      )}
      <ConnectedCatalog repository={repository} />
    </div>
  );
}

function ConnectedProjectDetail({
  id,
  repository,
  canWrite,
  onClose,
  onSaved,
}: {
  id: string;
  repository: ConnectedCloudRepository;
  canWrite: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [detail, setDetail] = useState<CloudProjectDetail | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [environmentName, setEnvironmentName] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [environment, setEnvironment] = useState('');
  const [kind, setKind] = useState<CloudServicePlanCreate['kind']>('app');
  const [provider, setProvider] =
    useState<CloudServicePlanCreate['provider_preference']>('recommend');
  const [region, setRegion] = useState<CloudServicePlanCreate['region_preference']>('recommend');
  const [budget, setBudget] = useState('');
  const environmentRequest = useRequestId();
  const serviceRequest = useRequestId();
  useEffect(() => {
    const controller = new AbortController();
    void repository
      .detail(id, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setDetail(result);
          setLoadError('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setDetail(null);
          setLoadError(message(e));
        }
      });
    return () => controller.abort();
  }, [repository, id, attempt]);
  async function mutate(fn: () => Promise<unknown>) {
    if (busy || !canWrite) return;
    setBusy(true);
    setError('');
    try {
      await fn();
      setAttempt((v) => v + 1);
      onSaved();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="page-stack">
      <div className="page-heading">
        <h3>{detail?.project.name ?? 'Project detail'}</h3>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
      {loadError ? (
        <>
          <Alert title={loadError} tone="danger" announce />
          <Button variant="secondary" onClick={() => setAttempt((v) => v + 1)}>
            Retry
          </Button>
        </>
      ) : !detail ? (
        <p role="status">Loading project…</p>
      ) : (
        <>
          {canWrite && (
            <ConnectedProjectSettings
              key={detail.project.id + ':' + detail.project.version}
              project={detail.project}
              busy={busy}
              save={(input) => void mutate(() => repository.update(id, input))}
            />
          )}
          <h4>Environments</h4>
          {detail.environments.length === 0 ? (
            <p>No environments.</p>
          ) : (
            <ul>
              {detail.environments.map((e) => (
                <li key={e.id}>
                  {e.name} · {e.kind}
                </li>
              ))}
            </ul>
          )}
          {canWrite && (
            <form
              className="onboard-form"
              onSubmit={(e) => {
                e.preventDefault();
                void mutate(async () => {
                  const input = { name: environmentName.trim() };
                  await repository.environment(id, {
                    ...input,
                    request_id: environmentRequest.get(input),
                  });
                  environmentRequest.clear();
                  setEnvironmentName('');
                });
              }}
            >
              <TextField
                id="connected-env-name"
                label="New environment"
                value={environmentName}
                required
                maxLength={64}
                onChange={(e) => setEnvironmentName(e.target.value)}
              />
              <Button disabled={busy} type="submit">
                Add environment
              </Button>
            </form>
          )}
          <h4>Service plans</h4>
          {detail.services.length === 0 ? (
            <p>No service plans.</p>
          ) : (
            <ul>
              {detail.services.map((s) => (
                <li key={s.id}>
                  {s.name} · {s.kind} ·{' '}
                  {detail.environments.find((e) => e.id === s.environment_id)?.name} · {s.state}
                </li>
              ))}
            </ul>
          )}
          {canWrite && detail.environments.length > 0 && (
            <form
              className="onboard-form"
              onSubmit={(e) => {
                e.preventDefault();
                void mutate(async () => {
                  const input = {
                    environment_id: environment || detail.environments[0]!.id,
                    name: serviceName.trim(),
                    kind,
                    provider_preference: provider,
                    region_preference: region,
                    budget_usd_minor: budgetMinor(budget),
                  };
                  await repository.service(id, {
                    ...input,
                    request_id: serviceRequest.get(input),
                  });
                  serviceRequest.clear();
                  setServiceName('');
                  setBudget('');
                });
              }}
            >
              <TextField
                id="connected-service-name"
                label="Service name"
                required
                maxLength={80}
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
              />
              <Field id="connected-service-env" label="Environment">
                <Select
                  id="connected-service-env"
                  value={environment || detail.environments[0]!.id}
                  onChange={(e) => setEnvironment(e.target.value)}
                >
                  {detail.environments.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="connected-service-kind" label="Service type">
                <Select
                  id="connected-service-kind"
                  value={kind}
                  onChange={(e) => {
                    const v = serviceKinds.find((k) => k === e.target.value);
                    if (v) setKind(v);
                  }}
                >
                  {serviceKinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </Select>
              </Field>
              <Field id="connected-service-provider" label="Provider preference">
                <Select
                  id="connected-service-provider"
                  value={provider}
                  onChange={(e) => {
                    const v = providers.find((k) => k === e.target.value);
                    if (v) setProvider(v);
                  }}
                >
                  {providers.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </Select>
              </Field>
              <Field id="connected-service-region" label="Region preference">
                <Select
                  id="connected-service-region"
                  value={region}
                  onChange={(e) => {
                    const v = regions.find((k) => k === e.target.value);
                    if (v) setRegion(v);
                  }}
                >
                  {regions.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </Select>
              </Field>
              <TextField
                id="connected-service-budget"
                label="Monthly budget (USD, optional)"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
              <Button disabled={busy} type="submit">
                Save service plan
              </Button>
            </form>
          )}
        </>
      )}
      {error && <Alert tone="danger" title={error} announce />}
    </Card>
  );
}
function ConnectedProjectSettings({
  project,
  busy,
  save,
}: {
  project: CloudProjectRecord;
  busy: boolean;
  save: (input: CloudProjectUpdate) => void;
}) {
  const [name, setName] = useState(project.name);
  const [budget, setBudget] = useState(budgetDollars(project.budget_usd_minor));
  const [threshold, setThreshold] = useState(project.budget_threshold);
  const [validation, setValidation] = useState('');
  return (
    <form
      className="onboard-form"
      onSubmit={(e) => {
        e.preventDefault();
        setValidation('');
        try {
          save({
            name: name.trim(),
            budget_usd_minor: budgetMinor(budget),
            budget_threshold: threshold,
            expected_version: project.version,
          });
        } catch (e) {
          setValidation(message(e));
        }
      }}
    >
      <h4>Project settings</h4>
      <TextField
        id="connected-edit-project-name"
        label="Project name"
        value={name}
        required
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        id="connected-edit-project-budget"
        label="Monthly budget (USD, optional)"
        inputMode="decimal"
        value={budget}
        onChange={(e) => setBudget(e.target.value)}
      />
      <Field id="connected-budget-threshold" label="Budget alert threshold">
        <Select
          id="connected-budget-threshold"
          value={threshold}
          onChange={(e) => {
            const v = e.target.value;
            if (v === '50' || v === '80' || v === '100') setThreshold(v);
          }}
        >
          {['50', '80', '100'].map((v) => (
            <option key={v} value={v}>
              {v}%
            </option>
          ))}
        </Select>
      </Field>
      <Button disabled={busy} type="submit">
        Save project settings
      </Button>
      {validation && <Alert tone="danger" title={validation} announce />}
    </form>
  );
}

function ConnectedCatalog({ repository }: { repository: ConnectedCloudRepository }) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<{
    providers: CloudProviderCatalog[];
    policies: CloudPricingPolicy[];
    templates: CloudTemplateVersion[];
  } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      repository.providers(controller.signal),
      repository.policies(controller.signal),
      repository.templates(controller.signal),
    ])
      .then(([providers, policies, templates]) => {
        if (!controller.signal.aborted) {
          setData({ providers, policies, templates });
          setError('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setData(null);
          setError(message(e));
        }
      });
    return () => controller.abort();
  }, [repository, attempt]);
  return (
    <Card className="page-stack">
      <h3>Provider catalog, pricing and templates</h3>
      {error ? (
        <>
          <Alert tone="danger" title={error} announce />
          <Button variant="secondary" onClick={() => setAttempt((v) => v + 1)}>
            Retry catalog
          </Button>
        </>
      ) : !data ? (
        <p role="status">Loading catalog…</p>
      ) : (
        <>
          <h4>Providers</h4>
          {data.providers.length === 0 ? (
            <p>No provider catalogs.</p>
          ) : (
            <ul>
              {data.providers.map((p) => (
                <li key={p.provider}>
                  {p.name} — {p.snapshot_state}
                  {p.observed_at ? ' · observed ' + p.observed_at : ''}
                </li>
              ))}
            </ul>
          )}
          <h4>Pricing policies</h4>
          {data.policies.length === 0 ? (
            <p>No published pricing policies.</p>
          ) : (
            <ul>
              {data.policies.map((p) => (
                <li key={p.key}>
                  {p.key} — default {Number(p.default_bps) / 100}% · minimum{' '}
                  {Number(p.minimum_bps) / 100}%
                </li>
              ))}
            </ul>
          )}
          <h4>Templates</h4>
          {data.templates.length === 0 ? (
            <p>No published templates.</p>
          ) : (
            <ul>
              {data.templates.map((t) => (
                <li key={t.key + ':' + t.version}>
                  {t.title} · version {t.version}
                  <p>{t.description}</p>
                </li>
              ))}
            </ul>
          )}
          <p>
            Catalog listing only. Provider capacity, quotes, deployment, and billing are not
            connected to this screen.
          </p>
        </>
      )}
    </Card>
  );
}
