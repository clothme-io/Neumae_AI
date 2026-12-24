'use client';
import Link from 'next/link';
import { Cloud, FolderKanban, Settings, Users, Server } from 'lucide-react';
import { Alert, Card, EmptyState, buttonClass } from '@neumae/ui';
import { productName } from '@neumae/brand';
import { activeExperience, resolveScope, usePreview, WorkspaceDirectory } from '@/modules/tenancy';
export function CloudHome() {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  if (!selected || selected.workspace.product !== 'cloud')
    return <WorkspaceDirectory product="cloud" />;
  const team = activeExperience(state) === 'team';
  const base = '/workspaces/' + selected.workspace.id;
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{productName('cloud')}</p>
          <h1>{team ? 'Team projects' : 'Your projects'}</h1>
          <p className="lead">{selected.workspace.name}</p>
        </div>
        <Link className={buttonClass('secondary')} href={base + '/settings'}>
          <Settings size={16} /> Workspace settings
        </Link>
      </div>
      <Alert title="Development preview">
        Project and infrastructure deployment services are not connected. No resources are
        provisioned or billed.
      </Alert>
      <div className="journey-grid">
        <Card className="journey-card">
          <FolderKanban size={23} />
          <h3>Projects</h3>
          <strong className="journey-value">0</strong>
        </Card>
        <Card className="journey-card">
          <Server size={23} />
          <h3>Active services</h3>
          <strong className="journey-value">0</strong>
        </Card>
        <Card className="journey-card">
          <Cloud size={23} />
          <h3>Compute usage</h3>
          <strong className="journey-value">Not connected</strong>
        </Card>
      </div>
      <Card>
        <EmptyState
          icon={<FolderKanban size={28} />}
          title="Your cloud projects will appear here"
          description="Deploy applications and services, configure environments and templates, and manage their infrastructure when the deployment preview is built."
        />
      </Card>
      {team && (
        <Link className="journey-link-card" href={base + '/members'}>
          <Users size={24} />
          <h3>Manage team</h3>
          <p>Review members and workspace roles.</p>
        </Link>
      )}
    </div>
  );
}
