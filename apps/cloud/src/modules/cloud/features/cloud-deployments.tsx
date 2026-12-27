'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Alert, Badge, Button, Card, EmptyState, Field, Select } from '@neumae/ui';
import { Circle, CheckCircle2, ListChecks } from 'lucide-react';
import {
  OperationsScope,
  type OperationsContext,
  type OperationsSelection,
} from './operations-scope';
import { cloudOperationsAvailability } from '../application/cloud-repository';
import {
  deploymentLabels,
  deploymentPlans,
  examplePaths,
  exampleScenarios,
  nextExampleStep,
  type DeploymentState,
  type ExampleScenario,
} from '../domain/deployment-lifecycle';
import { isAIKind, aiDetailHref } from '../domain/ai-plans';
import { infraDetailHref } from '../domain/infra-plans';

export function CloudDeployments(context: OperationsContext) {
  return (
    <OperationsScope name="deployments" context={context}>
      {(selection) => (
        <Deployments
          key={JSON.stringify([selection.projectId, selection.environment, selection.serviceId])}
          selection={selection}
        />
      )}
    </OperationsScope>
  );
}
function Deployments({ selection }: { selection: OperationsSelection }) {
  const [example, setExample] = useState(false);
  const rows = deploymentPlans(
    selection.projects,
    selection.projectId,
    selection.environment,
    selection.serviceId,
  );
  const history = selection.projects
    .filter((p) => !p.example && (!selection.projectId || p.id === selection.projectId))
    .flatMap((project) =>
      project.events
        .filter((event) => event.environment === selection.environment || !event.environment)
        .map((event, index) => ({ project, event, index })),
    );
  return (
    <div className="page-stack">
      <Alert title="Deployment service unavailable">
        {cloudOperationsAvailability.status === 'not-connected'
          ? 'Live deployment status, progress and logs are not connected. '
          : ''}
        Saved plans are not queued jobs and do not incur charges.
      </Alert>
      <dl className="cloud-project-metrics">
        <div>
          <dt>Saved plans</dt>
          <dd>{rows.length}</dd>
        </div>
        <div>
          <dt>Live deployments</dt>
          <dd>Unavailable</dd>
        </div>
        <div>
          <dt>Live activity</dt>
          <dd>Unavailable</dd>
        </div>
      </dl>
      <Card className="cloud-service-detail">
        <h2>Configuration plans</h2>
        {rows.length ? (
          <div className="cloud-project-service-list">
            {rows.map(({ project, service }) => (
              <div key={project.id + ':' + service.id} className="cloud-project-card-meta">
                <div>
                  <Link
                    href={
                      isAIKind(service.goal)
                        ? aiDetailHref(project.id, service.id)
                        : infraDetailHref(project.id, service.id)
                    }
                  >
                    {service.name}
                  </Link>
                  <p className="muted-copy">
                    {project.name} · {service.environment}
                  </p>
                </div>
                <Badge>Not deployed</Badge>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ListChecks size={24} />}
            title="No saved plans in this selection"
            description="Create a configuration plan in a project before reviewing its deployment status."
          />
        )}
      </Card>
      {!selection.serviceId && (
        <Card className="cloud-service-detail">
          <h2>Local project activity</h2>
          <p className="muted-copy">
            Temporary planning history, not a deployment log. Grouped by project.
          </p>
          {history.length ? (
            <ul className="cloud-deployment-activity">
              {history.map(({ project, event, index }) => (
                <li key={project.id + ':' + index}>
                  <span>
                    {project.name}: {event.description}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No local project activity.</p>
          )}
        </Card>
      )}
      {example ? (
        <ExampleLifecycle onClose={() => setExample(false)} />
      ) : (
        <Card className="cloud-service-detail">
          <h2>Explore a deployment lifecycle</h2>
          <p>
            Learn what queued, provisioning, running and terminal states look like in a fictional
            example. This does not affect your projects.
          </p>
          <Button variant="secondary" onClick={() => setExample(true)}>
            Explore example lifecycle
          </Button>
        </Card>
      )}
    </div>
  );
}
function ExampleLifecycle({ onClose }: { onClose: () => void }) {
  const [scenario, setScenario] = useState<ExampleScenario>(exampleScenarios[0]);
  const [history, setHistory] = useState<readonly DeploymentState[]>(['queued']);
  const state = history.at(-1)!;
  const terminal = nextExampleStep(scenario, history) === history;
  return (
    <Card className="cloud-service-detail">
      <Alert title="Fictional deployment example">
        This training exercise is separate from your workspace plans. No job, resource, request or
        charge is created.
      </Alert>
      <Field id="deployment-example-scenario" label="Example scenario">
        <Select
          id="deployment-example-scenario"
          value={scenario}
          onChange={(e) => {
            const value = exampleScenarios.find((s) => s === e.target.value);
            if (value) {
              setScenario(value);
              setHistory(['queued']);
            }
          }}
        >
          {exampleScenarios.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Field>
      <div aria-live="polite">
        <h2>{deploymentLabels[state]}</h2>
        <p>
          Example step {history.length} of {examplePaths[scenario].length} ·{' '}
          {terminal ? 'Terminal state' : 'In progress (fictional)'}
        </p>
      </div>
      <ol className="cloud-deployment-activity" aria-label="Example lifecycle steps">
        {examplePaths[scenario].map((step, index) => (
          <li key={step} aria-current={state === step ? 'step' : undefined}>
            <span>
              {index < history.length ? (
                <CheckCircle2 size={16} aria-hidden="true" />
              ) : (
                <Circle size={16} aria-hidden="true" />
              )}{' '}
              {deploymentLabels[step]} — {index < history.length ? 'Reached' : 'Not reached'}
            </span>
          </li>
        ))}
      </ol>
      <div className="cloud-plan-actions">
        <Button
          disabled={terminal}
          onClick={() => setHistory((current) => nextExampleStep(scenario, current))}
        >
          Next example step
        </Button>
        <Button variant="secondary" onClick={() => setHistory(['queued'])}>
          Restart example
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Return to workspace activity
        </Button>
      </div>
    </Card>
  );
}
