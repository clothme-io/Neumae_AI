'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight } from 'lucide-react';
import { Alert, Button, Card, EmptyState, Field, Select, Input, Progress } from '@neumae/ui';
import {
  OperationsScope,
  type OperationsContext,
  type OperationsSelection,
} from './operations-scope';
import {
  exampleMetrics,
  filterExampleLogs,
  scopedServices,
  telemetryViews,
  windows,
  type Severity,
  type TelemetryWindow,
} from '../domain/observability';
import { projectHref } from '../domain/projects';

export function CloudObservability(context: OperationsContext) {
  return (
    <OperationsScope context={context} name="observability">
      {(selection) => (
        <Observability
          key={[selection.projectId, selection.environment, selection.serviceId].join(':')}
          selection={selection}
        />
      )}
    </OperationsScope>
  );
}
function Observability({ selection }: { selection: OperationsSelection }) {
  const [demo, setDemo] = useState(false);
  const [view, setView] = useState<(typeof telemetryViews)[number]>('Overview');
  const services = scopedServices(
    selection.projects,
    selection.projectId,
    selection.environment,
  ).filter(({ service }) => !selection.serviceId || service.id === selection.serviceId);
  return (
    <div className="page-stack">
      <div className="cloud-ai-project-actions">
        <Button
          variant="secondary"
          onClick={() => {
            setDemo((d) => !d);
            setView('Overview');
          }}
        >
          {demo ? 'Return to workspace' : 'Explore example dashboard'}
        </Button>
      </div>
      <Alert title={demo ? 'Fictional telemetry dashboard' : 'Live telemetry not connected'}>
        {demo
          ? 'All metrics, events, traces and alerts below are fictional and unrelated to your project or service selection.'
          : 'Plans are not running services. Real health, logs, metrics, traces and alerts require verified provisioning and telemetry integration.'}
      </Alert>
      <div className="cloud-project-tabs" role="group" aria-label="Observability view">
        {telemetryViews.map((tab) => (
          <Button
            key={tab}
            variant={view === tab ? 'secondary' : 'ghost'}
            aria-pressed={view === tab}
            onClick={() => setView(tab)}
          >
            {tab}
          </Button>
        ))}
      </div>
      {demo ? (
        <ExampleTelemetry view={view} />
      ) : (
        <>
          {view === 'Overview' ? (
            <>
              <dl className="cloud-project-metrics">
                <div>
                  <dt>Service plans</dt>
                  <dd>{services.length}</dd>
                </div>
                <div>
                  <dt>Live health</dt>
                  <dd>Unavailable</dd>
                </div>
                <div>
                  <dt>Active alerts</dt>
                  <dd>Unavailable</dd>
                </div>
              </dl>
              {services.length ? (
                <section className="cloud-projects-panel">
                  <h2>Services in this environment</h2>
                  <div className="cloud-project-grid">
                    {services.map(({ project, service }) => (
                      <Link
                        className="cloud-goal-card"
                        key={project.id + ':' + service.id}
                        href={projectHref(project.id, service.environment)}
                      >
                        <div className="cloud-goal-icon">
                          <Activity size={24} aria-hidden="true" />
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </div>
                        <h3>{service.name}</h3>
                        <p>
                          {project.name} ·{' '}
                          {service.state === 'example' ? 'Illustrative service' : 'Not deployed'}
                        </p>
                        <p className="muted-copy">Health unavailable</p>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : (
                <EmptyState
                  title="No services in this environment"
                  description="Create or select a service plan to organize your monitoring requirements."
                />
              )}
            </>
          ) : (
            <Card className="cloud-service-detail">
              <h2>{view} unavailable</h2>
              <p className="muted-copy">
                No authorized live telemetry data is connected for this selection.
              </p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
function ExampleTelemetry({ view }: { view: (typeof telemetryViews)[number] }) {
  const [window, setWindow] = useState<TelemetryWindow>('Last hour');
  const [severity, setSeverity] = useState<Severity | 'All'>('All');
  const [search, setSearch] = useState('');
  const [trace, setTrace] = useState(false);
  const metrics = exampleMetrics(window);
  const last = metrics[metrics.length - 1];
  const logs = filterExampleLogs(window, severity, search);
  return (
    <div className="page-stack">
      <Field id="telemetry-window" label="Example time range">
        <Select
          id="telemetry-window"
          value={window}
          onChange={(e) => {
            const value = e.target.value;
            if (windows.some((w) => w === value)) setWindow(value as TelemetryWindow);
          }}
        >
          {windows.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </Select>
      </Field>
      {view === 'Overview' || view === 'Metrics' ? (
        <>
          <dl className="cloud-project-metrics">
            <div>
              <dt>Example CPU</dt>
              <dd>{last.cpu}%</dd>
            </div>
            <div>
              <dt>Example memory</dt>
              <dd>{last.memory}%</dd>
            </div>
            <div>
              <dt>Example alert</dt>
              <dd>Latency warning</dd>
            </div>
          </dl>
          <Card className="cloud-service-detail">
            <h2>Resource utilization (example)</h2>
            <div className="cloud-telemetry-metrics">
              {metrics.map((m) => (
                <div className="cloud-telemetry-row" key={m.period}>
                  <strong>{m.period}</strong>
                  <div>
                    <Progress value={m.cpu} label="CPU" />
                    <Progress value={m.memory} label="Memory" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      ) : view === 'Logs' ? (
        <Card className="cloud-service-detail">
          <h2>Example service logs</h2>
          <div className="cloud-ai-filters">
            <Field id="telemetry-level" label="Severity">
              <Select
                id="telemetry-level"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity | 'All')}
              >
                {['All', 'Info', 'Warning', 'Error'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field id="telemetry-search" label="Search example logs">
              <Input
                id="telemetry-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Field>
          </div>
          {logs.length ? (
            <ul className="cloud-ops-list">
              {logs.map((log) => (
                <li key={log.time}>
                  <strong>{log.severity}</strong>
                  <span>{log.message}</span>
                  <span className="muted-copy">{log.time}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No matching example logs"
              description="Change the time range or filters."
            />
          )}
        </Card>
      ) : view === 'Traces' ? (
        <Card className="cloud-service-detail">
          <h2>Example request trace</h2>
          <p className="muted-copy">
            Illustrative request: API → application → database. Total 180 ms.
          </p>
          <Button variant="secondary" aria-expanded={trace} onClick={() => setTrace((t) => !t)}>
            {trace ? 'Hide spans' : 'Inspect spans'}
          </Button>
          {trace && (
            <ul className="cloud-ops-list">
              <li>
                <strong>API</strong>
                <span>40 ms</span>
              </li>
              <li>
                <strong>Application</strong>
                <span>60 ms</span>
              </li>
              <li>
                <strong>Database</strong>
                <span>80 ms</span>
              </li>
            </ul>
          )}
        </Card>
      ) : (
        <Card className="cloud-service-detail">
          <h2>Example alert</h2>
          <p>
            <strong>Warning — request latency</strong>
          </p>
          <p>
            Illustrates a threshold breach. No real alert has fired and notifications are not
            connected.
          </p>
        </Card>
      )}
    </div>
  );
}
