'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Alert, Button, Card } from '@neumae/ui';
import { resolveScope, usePreview, WorkspaceDirectory } from '@neumae/account/tenancy';
import { useCloudProjects } from './project-preview';
import { InfrastructureUnavailable } from './cloud-infrastructure';
import { operationsHref } from '../domain/observability';
import { infraHref, infraSummary, infraTitle } from '../domain/infra-plans';
import { projectHref, type Service } from '../domain/projects';
import { projectIcons } from './project-icons';
import { findGoal } from '../domain/goals';
import { ServiceManagement } from './service-management';

export function CloudInfraDetail({
  projectId,
  serviceId,
}: {
  projectId?: string;
  serviceId: string;
}) {
  const { state } = usePreview();
  const scope = resolveScope(state, state.active);
  const { projects } = useCloudProjects();
  if (!state.identityId || scope?.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  const project = projects.find((item) => item.id === projectId);
  const service = project?.services.find((s) => s.id === serviceId);
  if (!project || !service || service.goal === 'train' || service.goal === 'serve')
    return <InfrastructureUnavailable />;
  return (
    <InfraDetail key={project.id + ':' + service.id} projectId={project.id} service={service} />
  );
}
function InfraDetail({ projectId, service }: { projectId: string; service: Service }) {
  const [tab, setTab] = useState('Overview');
  const tabs = [
    'Overview',
    'Configuration',
    'Connections',
    'Usage',
    'Activity',
    'Management',
    ...(['database', 'storage', 'volume', 'backups'].includes(service.goal) ? ['Backups'] : []),
    ...(service.goal === 'storage' ? ['Objects'] : []),
    ...(service.goal === 'volume' ? ['Attachments'] : []),
    ...(service.goal === 'cache' ? ['Keys'] : []),
    ...(service.goal === 'messaging' ? ['Queues'] : []),
    ...(service.goal === 'network' ? ['Network members'] : []),
    ...(service.goal === 'dns' ? ['DNS records'] : []),
    ...(service.goal === 'load-balancer' ? ['Targets'] : []),
  ];
  const Icon = projectIcons[service.goal];
  const rows = service.infraPlan
    ? infraSummary(service.infraPlan)
    : service.draft
      ? [
          { label: 'Workload', value: service.draft.objective },
          { label: 'Preference', value: service.draft.detail },
          { label: 'Region preference', value: service.draft.region },
          { label: 'Provider preference', value: service.draft.provider },
          { label: 'Monthly budget preference', value: '$' + service.draft.budget + ' USD' },
        ]
      : [];
  return (
    <div className="page-stack cloud-infra-page">
      <Link href={infraHref(undefined, projectId, service.environment)} className="cloud-back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Back to infrastructure
      </Link>
      <div className="page-heading">
        <div>
          <Icon size={28} strokeWidth={1.6} aria-hidden="true" />
          <h1>{service.name}</h1>
          <p className="lead">
            {service.infraPlan ? infraTitle(service.infraPlan.kind) : findGoal(service.goal)?.title}{' '}
            · {service.environment}
          </p>
        </div>
        <div className="cloud-ai-project-actions">
          <Link
            className="cloud-back-link"
            href={operationsHref('deployments', projectId, service.environment, service.id)}
          >
            Deployment activity
          </Link>
          <Link
            className="cloud-back-link"
            href={operationsHref('billing', projectId, service.environment, service.id)}
          >
            Usage & billing
          </Link>
          <Link className="cloud-back-link" href={projectHref(projectId, service.environment)}>
            View project
          </Link>
          <Link
            className="cloud-back-link"
            href={operationsHref('observability', projectId, service.environment, service.id)}
          >
            Observability
          </Link>
          <Link
            className="cloud-back-link"
            href={operationsHref('pricing', projectId, service.environment, service.id)}
          >
            Explore pricing
          </Link>
        </div>
      </div>
      <Alert title="No live service connected">
        {service.state === 'example'
          ? 'This is a fictional example service.'
          : 'This is a saved configuration plan.'}{' '}
        Provisioning, credentials and billing are not authorized.
      </Alert>
      <div className="cloud-project-tabs" role="group" aria-label="Infrastructure details">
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
              <dt>Status</dt>
              <dd>{service.state === 'example' ? 'Illustrative' : 'Not deployed'}</dd>
            </div>
            <div>
              <dt>Selected provider</dt>
              <dd>Not selected</dd>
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
                <dt>Estimated cost</dt>
                <dd>Quote unavailable</dd>
              </div>
              <div>
                <dt>Authorized charges</dt>
                <dd>None</dd>
              </div>
            </dl>
            <Button variant="secondary" onClick={() => setTab('Configuration')}>
              View configuration
            </Button>
          </Card>
        </>
      ) : tab === 'Management' ? (
        <ServiceManagement />
      ) : tab === 'Configuration' ? (
        <Card className="cloud-service-detail">
          <h2>Saved preferences</h2>
          {rows.length ? (
            <dl className="cloud-plan-summary">
              {rows.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="muted-copy">No real configuration is connected.</p>
          )}
        </Card>
      ) : (
        <Card className="cloud-service-detail">
          <h2>{tab} unavailable</h2>
          <p className="muted-copy">
            {tab === 'Connections'
              ? 'Connection instructions, addresses and credential controls require verified provisioning and authorization.'
              : tab === 'Backups'
                ? 'Backup and restore require an authorized resource and verified provider capabilities.'
                : tab === 'Usage'
                  ? 'Actual metering and invoiced usage require a connected billing service.'
                  : 'Live resource data and provider operations require verified provisioning and authorization.'}
          </p>
        </Card>
      )}
    </div>
  );
}
