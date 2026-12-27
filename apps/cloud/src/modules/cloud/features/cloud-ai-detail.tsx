'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BrainCircuit, Radio } from 'lucide-react';
import { Alert, Button, Card, Progress } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { operationsHref } from '../domain/observability';
import { aiHref } from '../domain/ai-plans';
import { projectHref, type Service } from '../domain/projects';
import { useCloudProjects } from './project-preview';
import { UnavailableAI } from './cloud-ai';
import { ServiceManagement } from './service-management';
import { minimumMarkupPercent } from '../domain/transparent-pricing';

export function CloudAIDetail({ projectId, serviceId }: { projectId?: string; serviceId: string }) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  const project = projects.find((item) => item.id === projectId);
  const service = project?.services.find((item) => item.id === serviceId);
  if (!project || !service || (service.goal !== 'train' && service.goal !== 'serve'))
    return <UnavailableAI />;
  return (
    <AIPlanDetail key={project.id + ':' + service.id} service={service} projectId={project.id} />
  );
}
function AIPlanDetail({ service, projectId }: { service: Service; projectId: string }) {
  const training = service.goal === 'train';
  const tabs = training
    ? ['Overview', 'Evaluation', 'Checkpoints', 'Logs']
    : ['Overview', 'Endpoint', 'Usage', 'Logs', 'Management'];
  const [tab, setTab] = useState('Overview');
  const Icon = training ? BrainCircuit : Radio;
  return (
    <div className="page-stack cloud-ai-page">
      <Link className="cloud-back-link" href={aiHref(undefined, projectId, service.environment)}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to AI workspace
      </Link>
      <div className="page-heading">
        <div>
          <Icon size={30} strokeWidth={1.6} aria-hidden="true" />
          <h1>{service.name}</h1>
          <p className="lead">
            {service.environment} ·{' '}
            {service.state === 'example' ? 'Illustrative service' : 'Plan saved · not deployed'}
          </p>
        </div>
        <Link
          className="cloud-back-link"
          href={operationsHref('deployments', projectId, service.environment, service.id)}
        >
          Deployment activity
        </Link>
        <Link className="cloud-back-link" href={projectHref(projectId, service.environment)}>
          View project
        </Link>
      </div>
      <Alert title={training ? 'No training job connected' : 'No serving endpoint connected'}>
        No deployment, data access, or charges are authorized. This is a temporary configuration or
        fictional example.
      </Alert>
      <div className="cloud-project-tabs" role="group" aria-label="AI plan details">
        {tabs.map((item) => (
          <Button
            key={item}
            variant={item === tab ? 'secondary' : 'ghost'}
            aria-pressed={item === tab}
            onClick={() => setTab(item)}
          >
            {item}
          </Button>
        ))}
      </div>
      {tab === 'Overview' ? (
        <>
          <dl className="cloud-project-metrics">
            <div>
              <dt>Status</dt>
              <dd>{service.state === 'example' ? 'Illustrative' : 'Not started'}</dd>
            </div>
            <div>
              <dt>{training ? 'Training progress' : 'Endpoint readiness'}</dt>
              <dd>Unavailable</dd>
            </div>
            <div>
              <dt>Actual usage</dt>
              <dd>Unavailable</dd>
            </div>
          </dl>
          <Card className="cloud-service-detail">
            <h2>Configuration</h2>
            <dl className="cloud-plan-summary">
              <div>
                <dt>Model source preference</dt>
                <dd>{service.aiPlan?.modelSource ?? service.draft?.detail ?? 'Not selected'}</dd>
              </div>
              {service.aiPlan?.kind === 'train' && (
                <>
                  <div>
                    <dt>Data source preference</dt>
                    <dd>{service.aiPlan.dataSource}</dd>
                  </div>
                  <div>
                    <dt>Training objective</dt>
                    <dd>{service.aiPlan.objective}</dd>
                  </div>
                </>
              )}
              {service.aiPlan?.kind === 'serve' && (
                <>
                  <div>
                    <dt>Access preference</dt>
                    <dd>{service.aiPlan.access}</dd>
                  </div>
                  <div>
                    <dt>Expected usage</dt>
                    <dd>{service.aiPlan.traffic}</dd>
                  </div>
                </>
              )}
              <div>
                <dt>Region preference</dt>
                <dd>{service.aiPlan?.region ?? service.draft?.region ?? 'Not selected'}</dd>
              </div>
              <div>
                <dt>Maximum budget preference</dt>
                <dd>
                  {service.aiPlan || service.draft
                    ? '$' + (service.aiPlan?.budget ?? service.draft?.budget) + ' USD'
                    : 'Not set'}
                </dd>
              </div>
              {service.aiPlan && (
                <div>
                  <dt>Neumae markup preference</dt>
                  <dd>{service.aiPlan.markupPreference ?? minimumMarkupPercent}%</dd>
                </div>
              )}
              <div>
                <dt>Estimated cost</dt>
                <dd>Quote unavailable</dd>
              </div>
            </dl>
          </Card>
        </>
      ) : tab === 'Management' ? (
        <ServiceManagement />
      ) : (
        <Card className="cloud-service-detail">
          <h2>{tab} unavailable</h2>
          <p className="muted-copy">
            {tab === 'Endpoint'
              ? 'An endpoint and its authorized connection instructions appear only after deployment, health and authentication verification.'
              : tab === 'Checkpoints'
                ? 'Verified checkpoint artifacts will appear after an authorized training job creates them.'
                : tab === 'Evaluation'
                  ? 'Evaluation evidence will appear only after a training and evaluation run.'
                  : 'No operational telemetry or metering is connected.'}
          </p>
        </Card>
      )}
    </div>
  );
}
const samples = [
  { step: 0, loss: 2.8 },
  { step: 100, loss: 2.2 },
  { step: 200, loss: 1.7 },
  { step: 300, loss: 1.45 },
  { step: 400, loss: 1.15 },
  { step: 500, loss: 0.92 },
  { step: 600, loss: 0.78 },
  { step: 680, loss: 0.72 },
];
export function CloudAIExample() {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  return <ExampleRun />;
}
function ExampleRun() {
  const [tab, setTab] = useState('Overview');
  const tabs = ['Overview', 'Evaluation', 'Checkpoints', 'Logs'];
  return (
    <div className="page-stack cloud-ai-page">
      <Link className="cloud-back-link" href="/cloud/ai">
        <ArrowLeft size={16} aria-hidden="true" /> Back to AI workspace
      </Link>
      <h1>Example training run</h1>
      <Alert title="Fictional training dashboard">
        All progress, metrics, costs, logs and checkpoints on this page are illustrative. No job is
        running and no charges are incurred.
      </Alert>
      <div className="cloud-project-tabs" role="group" aria-label="Training dashboard view">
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
      {tab === 'Overview' ? (
        <>
          <dl className="cloud-project-metrics">
            <div>
              <dt>Example progress</dt>
              <dd>68%</dd>
            </div>
            <div>
              <dt>Example elapsed time</dt>
              <dd>42m</dd>
            </div>
            <div>
              <dt>Illustrative usage</dt>
              <dd>$18.20</dd>
            </div>
          </dl>
          <Progress value={68} label="Illustrative training progress" />
          <Card className="cloud-ai-chart">
            <h2>Illustrative training loss</h2>
            <svg
              viewBox="0 0 360 175"
              role="img"
              aria-label="Illustrative training loss declines from 2.8 at step zero to 0.72 at step 680 over eight example points."
            >
              <path d="M38 12V145H342" fill="none" stroke="currentColor" opacity=".4" />
              {[0, 1, 2, 3].map((value) => (
                <g key={value}>
                  <line
                    x1="38"
                    x2="342"
                    y1={145 - value * 43}
                    y2={145 - value * 43}
                    stroke="currentColor"
                    opacity=".12"
                  />
                  <text x="22" y={149 - value * 43} fontSize="10" fill="currentColor">
                    {value}
                  </text>
                </g>
              ))}
              <polyline
                points={samples
                  .map((item) => [38 + (item.step / 680) * 304, 145 - item.loss * 43].join(','))
                  .join(' ')}
                stroke="currentColor"
                strokeWidth="2.5"
                fill="none"
                strokeLinejoin="round"
              />
              {samples.map((item) => (
                <circle
                  key={item.step}
                  cx={38 + (item.step / 680) * 304}
                  cy={145 - item.loss * 43}
                  r="2.7"
                  fill="currentColor"
                />
              ))}
              <text x="37" y="165" fontSize="10" fill="currentColor">
                0
              </text>
              <text x="319" y="165" fontSize="10" fill="currentColor">
                680
              </text>
              <text x="176" y="165" fontSize="10" fill="currentColor">
                Step
              </text>
            </svg>
            <details>
              <summary>View example loss values</summary>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Step</th>
                    <th scope="col">Loss</th>
                  </tr>
                </thead>
                <tbody>
                  {samples.map((item) => (
                    <tr key={item.step}>
                      <td>{item.step}</td>
                      <td>{item.loss.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </Card>
        </>
      ) : tab === 'Evaluation' ? (
        <Card className="cloud-service-detail">
          <h2>Evaluation pending</h2>
          <p className="muted-copy">
            Training loss is not an evaluation of model quality. This example contains no verified
            benchmark results.
          </p>
        </Card>
      ) : tab === 'Checkpoints' ? (
        <Card className="cloud-service-detail">
          <h2>Illustrative checkpoints</h2>
          {['Checkpoint 001', 'Checkpoint 002', 'Checkpoint 003'].map((name) => (
            <div className="cloud-project-card-meta" key={name}>
              <span>{name}</span>
              <span>Example only · no artifact</span>
            </div>
          ))}
        </Card>
      ) : (
        <Card className="cloud-service-detail">
          <h2>Illustrative activity</h2>
          <p>Example: configuration reviewed</p>
          <p>Example: training step reported</p>
          <p className="muted-copy">No live log stream or training runtime exists.</p>
        </Card>
      )}
    </div>
  );
}
