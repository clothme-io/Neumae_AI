'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Field,
  Select,
  Textarea,
  TextField,
  buttonClass,
} from '@neumae/ui';
import {
  contributorDisciplines,
  contributorStatuses,
  type ContributorApplication,
  type ContributorCommand,
  type ContributorDiscipline,
} from '@neumae/contracts';
import {
  canDecideRecord,
  canReviewRecord,
  canWorkRecord,
  isOpen,
  reviewTeam,
  statusLabels,
  tracks,
} from '../../domain/contributors';
import { useContributor } from '../contributor-programme/context';
import { PreviewNotice, StatusBadge } from '../contributor-programme/shared';
function RecordReview({
  record,
  onClose,
}: {
  record: ContributorApplication;
  onClose: () => void;
}) {
  const { scope, dispatch } = useContributor();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [text, setText] = useState('');
  const [assigned, setAssigned] = useState(record.assignedTo ?? scope?.identityId ?? 'casey');
  const [outcome, setOutcome] = useState<'accepted' | 'rejected'>('accepted');
  const [confirm, setConfirm] = useState(false);
  const canAssign =
    canReviewRecord(scope, record) &&
    ['submitted', 'under-review', 'appeal-requested'].includes(record.status);
  const canWork = canWorkRecord(scope, record) && record.status === 'under-review';
  const canDecide = canDecideRecord(scope, record);
  const open = isOpen(record.status);
  function act(command: ContributorCommand) {
    const result = dispatch(command);
    setFeedback({ ok: result.ok, text: result.ok ? result.message : result.error });
    if (result.ok) {
      setText('');
      setConfirm(false);
    }
  }
  return (
    <section className="contributor-form" aria-label="Application review details">
      <div className="contributor-review-header">
        <div>
          <h2>{record.displayName}</h2>
          <p className="muted-copy">{record.id}</p>
        </div>
        <StatusBadge status={record.status} />
        <Button variant="secondary" onClick={onClose}>
          Close review
        </Button>
      </div>
      <Card className="contributor-form">
        <h3>Supporting information</h3>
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
          <div>
            <dt>Assigned reviewer</dt>
            <dd>{reviewTeam.find((r) => r.id === record.assignedTo)?.label ?? 'Unassigned'}</dd>
          </div>
        </dl>
        {record.recommendation && (
          <Alert title={'Recommendation: ' + statusLabels[record.recommendation.outcome]}>
            {record.recommendation.reason} ·{' '}
            {reviewTeam.find((r) => r.id === record.recommendation?.by)?.label}
          </Alert>
        )}
      </Card>
      {open && (
        <Card className="contributor-form">
          <h3>Reviewer assignment and independence</h3>
          {canAssign && (
            <>
              <Field id="assigned-reviewer" label="Qualified preview reviewer">
                <Select
                  id="assigned-reviewer"
                  value={assigned}
                  onChange={(e) => setAssigned(e.target.value)}
                >
                  {reviewTeam
                    .filter(
                      (r) =>
                        r.id !== record.identityId &&
                        !record.conflicts.includes(r.id) &&
                        !(record.appealReview && record.decisionBy === r.id),
                    )
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                </Select>
              </Field>
              <Button
                variant="secondary"
                onClick={() => act({ type: 'assign', id: record.id, reviewerId: assigned })}
              >
                Assign reviewer
              </Button>
            </>
          )}
          <p className="muted-copy">
            A disclosed conflict removes your access to this record. An admission decision requires
            another reviewer’s recommendation.
          </p>
          {confirm ? (
            <div className="contributor-actions">
              <Button
                variant="danger"
                onClick={() => {
                  act({ type: 'recuse', id: record.id });
                }}
              >
                Confirm recusal
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setConfirm(true)}>
              Disclose conflict and recuse
            </Button>
          )}
        </Card>
      )}
      {(canWork || canDecide) && (
        <Card className="contributor-form">
          <h3>{canDecide ? 'Independent admission decision' : 'Review actions'}</h3>
          <Field
            id="review-message"
            label={canDecide ? 'Applicant-facing decision rationale' : 'Fictional review message'}
            hint={
              canDecide
                ? 'This decision rationale is visible to the applicant.'
                : 'Private notes and recommendations are review-only. Requests for information are visible to the applicant.'
            }
          >
            <Textarea
              id="review-message"
              aria-describedby="review-message-hint"
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
            />
          </Field>
          {canWork && (
            <div className="contributor-actions">
              <Button
                variant="secondary"
                onClick={() => act({ type: 'note', id: record.id, message: text })}
              >
                Record private note
              </Button>
              <Button
                variant="secondary"
                onClick={() => act({ type: 'request-information', id: record.id, message: text })}
              >
                Request information
              </Button>
            </div>
          )}
          <Field id="review-outcome" label={canDecide ? 'Final decision' : 'Recommendation'}>
            <Select
              id="review-outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as 'accepted' | 'rejected')}
            >
              <option value="accepted">Accept</option>
              <option value="rejected">Do not accept</option>
            </Select>
          </Field>
          <Button
            onClick={() =>
              act({
                type: canDecide ? 'decide' : 'recommend',
                id: record.id,
                outcome,
                message: text,
              })
            }
          >
            {canDecide ? 'Record preview decision' : 'Submit recommendation'}
          </Button>
        </Card>
      )}
      {open && !canWork && !canDecide && (
        <Alert title="Review action unavailable">
          {record.status === 'recommended'
            ? 'A different authorized reviewer must record the admission decision.'
            : record.status === 'information-requested'
              ? 'Wait for the applicant’s response.'
              : 'Assign an eligible reviewer before submitting notes or a recommendation.'}
        </Alert>
      )}
      <Card className="contributor-form">
        <h3>Review activity</h3>
        <ol className="contributor-timeline">
          {record.events.map((e) => (
            <li key={e.id}>
              <div className="contributor-actions">
                <strong>{e.label}</strong>
                <Badge tone={e.visibility === 'review' ? 'neutral' : 'info'}>
                  {e.visibility === 'review' ? 'Review only' : 'Applicant visible'}
                </Badge>
              </div>
              {e.message && <p>{e.message}</p>}
            </li>
          ))}
        </ol>
      </Card>
      {feedback && (
        <Alert tone={feedback.ok ? 'success' : 'danger'} title={feedback.text} announce />
      )}
    </section>
  );
}
export function ContributorReview() {
  const { reviewer, queue, invitations, dispatch } = useContributor();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [discipline, setDiscipline] = useState('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [inviteTrack, setInviteTrack] = useState<ContributorDiscipline>('researcher');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  if (!reviewer)
    return (
      <div className="page-stack">
        <h1>Contributor review</h1>
        <EmptyState
          title="Programme review access required"
          description="Organization ownership or contributor membership does not grant programme review access. Sign in with Casey or Riley to explore the fictional review console."
          action={
            <Link href="/sign-in" className={buttonClass()}>
              Choose reviewer identity
            </Link>
          }
        />
      </div>
    );
  const records = queue.filter(
    (r) =>
      (status === 'all' || r.status === status) &&
      (discipline === 'all' || r.draft.disciplines.some((d) => d === discipline)) &&
      (r.displayName + ' ' + r.id).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const record = queue.find((r) => r.id === selected);
  function act(command: ContributorCommand) {
    const result = dispatch(command);
    setFeedback({ ok: result.ok, text: result.ok ? result.message : result.error });
    if (result.ok && command.type === 'invite') setEmail('');
  }
  return (
    <div className="page-stack contributor-page">
      <div className="page-heading">
        <div>
          <h1>Contributor applications</h1>
          <p className="lead">Programme review · {reviewer.label}</p>
        </div>
        <Badge>Independent review preview</Badge>
      </div>
      <PreviewNotice />
      <div className="contributor-grid four">
        {[
          { label: 'Applications', value: queue.length },
          {
            label: 'In review',
            value: queue.filter((r) =>
              ['under-review', 'recommended', 'appeal-requested'].includes(r.status),
            ).length,
          },
          { label: 'Accepted', value: queue.filter((r) => r.status === 'accepted').length },
          {
            label: 'Awaiting information',
            value: queue.filter((r) => r.status === 'information-requested').length,
          },
        ].map((m) => (
          <Card key={m.label} className="contributor-metric">
            <p>{m.label}</p>
            <strong>{m.value}</strong>
          </Card>
        ))}
      </div>
      <Card className="contributor-form">
        <h2>Application queue</h2>
        <div className="contributor-grid three">
          <TextField
            id="review-search"
            label="Search applications"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or reference"
          />
          <Field id="review-status" label="Application status">
            <Select id="review-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {contributorStatuses.map((s) => (
                <option key={s} value={s}>
                  {statusLabels[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="review-track" label="Discipline">
            <Select
              id="review-track"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
            >
              <option value="all">All disciplines</option>
              {contributorDisciplines.map((d) => (
                <option key={d} value={d}>
                  {tracks[d].label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <DataTable
          caption="Contributor application queue"
          rows={records}
          getRowKey={(r) => r.id}
          empty="No applications match your filters."
          columns={[
            {
              id: 'person',
              header: 'Applicant',
              cell: (r) => (
                <div>
                  <strong>{r.displayName}</strong>
                  <p className="muted-copy">{r.id}</p>
                </div>
              ),
            },
            { id: 'discipline', header: 'Discipline', cell: (r) => tracks[r.draft.primary].label },
            { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
            {
              id: 'action',
              header: 'Review',
              cell: (r) => (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSelected(r.id)}
                  aria-label={'Review ' + r.displayName}
                >
                  Review
                </Button>
              ),
            },
          ]}
        />
      </Card>
      {record && <RecordReview key={record.id} record={record} onClose={() => setSelected(null)} />}
      {selected && !record && (
        <Alert title="Record no longer available" tone="warning">
          Review access has been removed from the selected record.
        </Alert>
      )}
      <Card className="contributor-form">
        <h2>Founding contributor invitations</h2>
        <p className="muted-copy">
          Create and revoke fictional invitation drafts. No emails are sent; generated codes remain
          in this session. Alex can try the seeded FOUNDING-DEMO code.
        </p>
        <form
          className="contributor-invite-form"
          onSubmit={(e) => {
            e.preventDefault();
            act({ type: 'invite', id: crypto.randomUUID(), email, discipline: inviteTrack });
          }}
          noValidate
        >
          <TextField
            id="invite-email"
            label="Fictional email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="researcher@example.test"
          />
          <Field id="invite-track" label="Invitation discipline">
            <Select
              id="invite-track"
              value={inviteTrack}
              onChange={(e) => setInviteTrack(e.target.value as ContributorDiscipline)}
            >
              {contributorDisciplines.map((d) => (
                <option key={d} value={d}>
                  {tracks[d].label}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit">Create draft invitation</Button>
        </form>
        <DataTable
          caption="Programme invitation drafts"
          rows={invitations}
          getRowKey={(i) => i.id}
          columns={[
            { id: 'email', header: 'Email', cell: (i) => <span>{i.email}</span> },
            { id: 'track', header: 'Discipline', cell: (i) => tracks[i.discipline].label },
            { id: 'code', header: 'Preview code', cell: (i) => <code>{i.code}</code> },
            {
              id: 'status',
              header: 'Status',
              cell: (i) => <Badge>{i.status === 'draft' ? 'Draft' : 'Revoked'}</Badge>,
            },
            {
              id: 'action',
              header: 'Action',
              cell: (i) =>
                i.status === 'draft' ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={'Revoke ' + i.email}
                    onClick={() => act({ type: 'revoke-invitation', id: i.id })}
                  >
                    Revoke
                  </Button>
                ) : (
                  <span>—</span>
                ),
            },
          ]}
        />
        {feedback && (
          <Alert tone={feedback.ok ? 'success' : 'danger'} title={feedback.text} announce />
        )}
      </Card>
    </div>
  );
}
