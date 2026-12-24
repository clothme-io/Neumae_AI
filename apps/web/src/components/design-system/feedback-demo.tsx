'use client';
import { useState } from 'react';
import { CircleCheck, CircleAlert, Info, Search, ShieldAlert, Clock3 } from 'lucide-react';
import { Alert, Badge, Button, Card, EmptyState, Progress, Skeleton } from '@neumae/ui';
const stages = ['Queued', 'Provisioning', 'Running', 'Completed', 'Failed'] as const;
type Stage = (typeof stages)[number];
const progress: Record<Stage, number> = {
  Queued: 0,
  Provisioning: 24,
  Running: 64,
  Completed: 100,
  Failed: 64,
};
export function FeedbackDemo() {
  const [stage, setStage] = useState<Stage>('Running');
  const [empty, setEmpty] = useState(true);
  return (
    <div className="workshop-stack">
      <Card className="workshop-section">
        <div className="workshop-section-heading">
          <div>
            <h2>Status and alerts</h2>
            <p>Convey state with language and iconography, never color alone.</p>
          </div>
        </div>
        <div className="workshop-status-grid">
          <Alert tone="success" title="Evaluation complete" icon={<CircleCheck size={18} />}>
            The example passed its review.
          </Alert>
          <Alert tone="warning" title="Budget threshold" icon={<CircleAlert size={18} />}>
            An example compute limit is approaching.
          </Alert>
          <Alert tone="danger" title="Access denied" icon={<ShieldAlert size={18} />}>
            Your example role cannot perform this action.
          </Alert>
          <Alert tone="info" title="Pending review" icon={<Info size={18} />}>
            An example submission awaits independent review.
          </Alert>
        </div>
        <div className="workshop-actions">
          <Badge>Draft</Badge>
          <Badge tone="success">Ready</Badge>
          <Badge tone="warning">Pending</Badge>
          <Badge tone="danger">Failed</Badge>
          <Badge tone="info">Review</Badge>
        </div>
      </Card>
      <div className="workshop-grid">
        <Card className="workshop-section">
          <div className="workshop-section-heading">
            <div>
              <h2>Task progress</h2>
              <p>Explore synthetic workflow statuses.</p>
            </div>
          </div>
          <div className="workshop-actions">
            {stages.map((item) => (
              <Button
                size="sm"
                key={item}
                variant={stage === item ? 'primary' : 'secondary'}
                aria-pressed={stage === item}
                onClick={() => setStage(item)}
              >
                {item}
              </Button>
            ))}
          </div>
          <div className="workshop-progress-card">
            <div className="workshop-progress-line">
              <Clock3 size={18} />
              <strong>Example job</strong>
              <Badge
                tone={stage === 'Completed' ? 'success' : stage === 'Failed' ? 'danger' : 'neutral'}
              >
                {stage}
              </Badge>
            </div>
            <Progress label="Illustrative progress" value={progress[stage]} />
          </div>
          {stage === 'Failed' && (
            <Alert tone="danger" title="Example failed">
              Select another state to inspect its presentation.
            </Alert>
          )}
        </Card>
        <Card className="workshop-section">
          <div className="workshop-section-heading">
            <div>
              <h2>Empty and loading</h2>
              <p>Preview two common asynchronous states.</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => setEmpty(!empty)}>
              {empty ? 'Show loading' : 'Show empty'}
            </Button>
          </div>
          {empty ? (
            <EmptyState
              title="No matching items"
              description="Adjust the filter to find more results."
              icon={<Search size={20} />}
            />
          ) : (
            <div className="workshop-skeletons" role="status" aria-label="Example loading">
              <Skeleton className="skeleton-title" />
              <Skeleton />
              <Skeleton />
              <Skeleton className="skeleton-short" />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
