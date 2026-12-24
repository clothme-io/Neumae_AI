'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Card, EmptyState, Field, Textarea, buttonClass } from '@neumae/ui';
import { canWithdraw, tracks } from '../../domain/contributors';
import { useContributor } from '../contributor-programme/context';
import {
  PreviewNotice,
  ProgrammeLinks,
  SignInNotice,
  StatusBadge,
} from '../contributor-programme/shared';
export function ApplicationTracking() {
  const { scope, applicant, dispatch } = useContributor();
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  if (!scope) return <SignInNotice />;
  if (!applicant)
    return (
      <div className="page-stack">
        <ProgrammeLinks />
        <h1>My application</h1>
        <PreviewNotice />
        <EmptyState
          title="No application yet"
          description="Start a founding contributor application for your areas of expertise."
          action={
            <Link className={buttonClass()} href="/contribute/apply">
              Start application
            </Link>
          }
        />
      </div>
    );
  const record = applicant;
  function run(type: 'respond' | 'appeal' | 'withdraw') {
    const result = dispatch(
      type === 'withdraw' ? { type, id: record.id } : { type, id: record.id, message },
    );
    setFeedback({ ok: result.ok, text: result.ok ? result.message : result.error });
    if (result.ok) {
      setMessage('');
      setConfirmWithdraw(false);
    }
  }
  return (
    <div className="page-stack contributor-page">
      <ProgrammeLinks />
      <div className="page-heading">
        <div>
          <h1>My application</h1>
          <p className="lead">
            {record.displayName} · {record.id}
          </p>
        </div>
        <StatusBadge status={record.status} />
      </div>
      <PreviewNotice />
      <div className="contributor-grid two">
        <Card className="contributor-form">
          <h2>Application activity</h2>
          <ol className="contributor-timeline">
            {record.events.map((e) => (
              <li key={e.id}>
                <strong>{e.label}</strong>
                {e.message && <p>{e.message}</p>}
              </li>
            ))}
          </ol>
          {record.status === 'submitted' && (
            <p className="muted-copy">Waiting for assignment to a programme reviewer.</p>
          )}
          {record.status === 'under-review' && (
            <p className="muted-copy">An authorized reviewer is assessing this example.</p>
          )}
          {record.status === 'recommended' && (
            <p className="muted-copy">A separate admission decision is pending.</p>
          )}
          {record.status === 'accepted' && (
            <Link className={buttonClass()} href="/labs/contributors">
              Open contributor dashboard
            </Link>
          )}
          {record.status === 'appeal-requested' && (
            <p className="muted-copy">The example appeal is awaiting independent reassessment.</p>
          )}
        </Card>
        <Card className="contributor-form">
          <h2>Application details</h2>
          <dl className="contributor-details">
            <div>
              <dt>Disciplines</dt>
              <dd>{record.draft.disciplines.map((d) => tracks[d].label).join(', ')}</dd>
            </div>
            <div>
              <dt>Expertise</dt>
              <dd>
                {record.draft.disciplines
                  .map((d) =>
                    [record.draft.expertise[d], record.draft.trackDetails[d]]
                      .filter(Boolean)
                      .join(' — '),
                  )
                  .join('; ')}
              </dd>
            </div>
            <div>
              <dt>Background</dt>
              <dd>{record.draft.background}</dd>
            </div>
            <div>
              <dt>Supporting evidence</dt>
              <dd>{record.draft.evidence || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Interests</dt>
              <dd>{record.draft.interests}</dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>{record.draft.availability}</dd>
            </div>
            <div>
              <dt>Collaboration</dt>
              <dd>{record.draft.collaboration}</dd>
            </div>
          </dl>
        </Card>
      </div>
      {(record.status === 'information-requested' || record.status === 'rejected') && (
        <Card className="contributor-form">
          <h2>
            {record.status === 'rejected' ? 'Request an appeal' : 'Supply additional information'}
          </h2>
          <Field
            id="applicant-message"
            label={record.status === 'rejected' ? 'Appeal rationale' : 'Response to reviewer'}
          >
            <Textarea
              id="applicant-message"
              maxLength={600}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </Field>
          <Button onClick={() => run(record.status === 'rejected' ? 'appeal' : 'respond')}>
            {record.status === 'rejected' ? 'Request preview appeal' : 'Send preview response'}
          </Button>
        </Card>
      )}
      {canWithdraw(record.status) && (
        <Card className="contributor-form">
          <h2>Withdraw application</h2>
          <p className="muted-copy">Withdrawal closes this synthetic application.</p>
          {confirmWithdraw ? (
            <div className="contributor-actions">
              <Button variant="danger" onClick={() => run('withdraw')}>
                Confirm withdrawal
              </Button>
              <Button variant="secondary" onClick={() => setConfirmWithdraw(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmWithdraw(true)}>
              Withdraw application
            </Button>
          )}
        </Card>
      )}
      {feedback && (
        <Alert tone={feedback.ok ? 'success' : 'danger'} title={feedback.text} announce />
      )}
    </div>
  );
}
