'use client';
import Link from 'next/link';
import { Brain, Database, ShieldCheck, Users, Settings } from 'lucide-react';
import { Alert, Card, EmptyState, buttonClass } from '@neumae/ui';
import { productName } from '@neumae/brand';
import { resolveScope, usePreview, WorkspaceDirectory } from '@/modules/tenancy';
export function EnterpriseHome() {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  if (!selected || selected.workspace.product !== 'enterprise')
    return <WorkspaceDirectory product="enterprise" />;
  const base = '/workspaces/' + selected.workspace.id;
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{productName('enterprise')}</p>
          <h1>Living Models</h1>
          <p className="lead">{selected.workspace.name}</p>
        </div>
        <Link className={buttonClass('secondary')} href={base + '/settings'}>
          <Settings size={16} /> Workspace settings
        </Link>
      </div>
      <Alert title="Institutional development preview">
        This fictional tenant is isolated only by local demo rules. No private model, data
        ingestion, processing or production authorization exists.
      </Alert>
      <div className="journey-grid">
        <Card className="journey-card">
          <Brain size={23} />
          <h3>Models created</h3>
          <strong className="journey-value">0</strong>
        </Card>
        <Card className="journey-card">
          <Database size={23} />
          <h3>Knowledge sources</h3>
          <strong className="journey-value">Not connected</strong>
        </Card>
        <Card className="journey-card">
          <ShieldCheck size={23} />
          <h3>Private deployments</h3>
          <strong className="journey-value">0</strong>
        </Card>
      </div>
      <Card>
        <EmptyState
          icon={<Brain size={28} />}
          title="Your institutional models will appear here"
          description="Create, govern and privately deploy Living Models when model and data services are connected."
        />
      </Card>
      <div className="journey-grid">
        <Link className="journey-link-card" href={base + '/members'}>
          <Users size={23} />
          <h3>Team and access</h3>
          <p>Manage fictional members and roles.</p>
        </Link>
        <Link className="journey-link-card" href={base + '/permissions'}>
          <ShieldCheck size={23} />
          <h3>Governance</h3>
          <p>Review available workspace permissions.</p>
        </Link>
      </div>
    </div>
  );
}
