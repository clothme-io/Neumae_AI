'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Badge, Button, Card, EmptyState } from '@neumae/ui';
import type { ResearchCommand, ResearchRole, ResearchTask } from '@neumae/contracts';
import type { ResearchDetail } from '../../application/ports/research-repository';
import { allowedRoles, canWrite, roleNames, visibilityNames } from '../../domain/research';
import { useResearch } from './context';
import {
  Choice,
  DisciplineFields,
  disciplines,
  FeedbackNotice,
  FormCard,
  idFor,
  projectPath,
  Text,
  useFeedback,
  value,
} from './shared';
type ScopedCommand = Extract<ResearchCommand, { scope: { projectId: string } }>;
type Action = ScopedCommand extends infer C
  ? C extends ScopedCommand
    ? Omit<C, 'scope'>
    : never
  : never;
export function useProjectActions(detail: ResearchDetail) {
  const { dispatch } = useResearch();
  const { feedback, report } = useFeedback();
  return {
    feedback,
    act: (command: Action) =>
      report(dispatch({ ...command, scope: detail.scope } as ResearchCommand)),
  };
}
export function nameOf(p: ResearchDetail['project'], id: string) {
  return (
    p.members.find((m) => m.identityId === id)?.name ??
    p.requests.find((r) => r.identityId === id)?.name ??
    'Former contributor'
  );
}
export function writable({ project, role }: ResearchDetail) {
  return project.status === 'active' && canWrite(role);
}
export function TeamPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p, role } = detail;
  const { candidates } = useResearch();
  const { act, feedback } = useProjectActions(detail);
  const available = candidates(p.id);
  const [candidate, setCandidate] = useState('');
  const selected = available.find((c) => c.identityId === candidate) ?? available[0];
  const lead = role === 'lead' && p.status === 'active';
  return (
    <div className="page-stack">
      <section className="contributor-section">
        <h2>Project members</h2>
        <p className="muted-copy">
          Project roles do not grant contributor tier, tenant ownership, compute, or release
          authority.
        </p>
        <Card className="research-list">
          {p.members.map((m) => (
            <div className="research-list-row" key={m.identityId}>
              <div className="research-avatar" aria-hidden="true">
                {m.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </div>
              <div className="research-fill">
                <strong>{m.name}</strong>
                <p className="muted-copy">{roleNames[m.role]}</p>
              </div>
              <Badge>{m.identityId === detail.scope.identityId ? 'You' : 'Member'}</Badge>
            </div>
          ))}
        </Card>
      </section>
      {lead && (
        <>
          <section className="contributor-section">
            <h2>Membership requests and invitations</h2>
            {p.requests.length ? (
              <div className="contributor-grid two">
                {p.requests.map((r, i) => (
                  <Card className="research-form-card" key={r.identityId + '-' + i}>
                    <div className="research-inline">
                      <strong>{r.name}</strong>
                      <Badge>{r.status}</Badge>
                    </div>
                    <p>
                      {r.kind === 'request' ? 'Join request' : 'Invitation'} · {roleNames[r.role]}
                    </p>
                    {r.kind === 'request' && r.status === 'pending' && (
                      <div className="research-inline">
                        <Button
                          size="sm"
                          onClick={() =>
                            act({
                              type: 'decide-request',
                              identityId: r.identityId,
                              role: r.role,
                              accept: true,
                            })
                          }
                        >
                          Approve request
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            act({
                              type: 'decide-request',
                              identityId: r.identityId,
                              role: r.role,
                              accept: false,
                            })
                          }
                        >
                          Decline
                        </Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No membership requests"
                description="Project-specific invitations and join requests will appear here."
              />
            )}
          </section>
          {selected && p.visibility !== 'private' ? (
            <FormCard
              title="Invite a contributor"
              submit="Create preview invitation"
              onSubmit={(d) =>
                act({
                  type: 'invite',
                  identityId: selected.identityId,
                  role: value(d, 'role') as ResearchRole,
                })
              }
            >
              <label className="ui-field-label" htmlFor="research-candidate">
                Contributor
              </label>
              <select
                id="research-candidate"
                className="ui-input"
                value={selected.identityId}
                onChange={(e) => setCandidate(e.target.value)}
              >
                {available.map((c) => (
                  <option value={c.identityId} key={c.identityId}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Choice
                key={selected.identityId}
                name="role"
                label="Project role"
                options={allowedRoles(selected.disciplines).map((r) => ({
                  value: r,
                  label: roleNames[r],
                }))}
              />
              <p className="muted-copy">
                Invitations are simulated; recipients are not emailed. Explore the seeded invitation
                scenario with a separate preview account.
              </p>
            </FormCard>
          ) : (
            <p className="muted-copy">
              {p.visibility === 'private'
                ? 'Private projects do not support cross-tenant invitations in this preview.'
                : 'No additional accepted demo contributors are available to invite.'}
            </p>
          )}
        </>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
export function TasksPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p, role } = detail;
  const { act, feedback } = useProjectActions(detail);
  const statuses: ResearchTask['status'][] = ['To do', 'In progress', 'Done'];
  return (
    <div className="page-stack">
      <div>
        <h2>Tasks</h2>
        <p className="muted-copy">
          Coordinate research, data review and engineering work without running any jobs.
        </p>
      </div>
      <div className="research-board">
        {statuses.map((status) => (
          <section className="research-column" key={status}>
            <div className="research-inline">
              <h3>{status}</h3>
              <Badge>{p.tasks.filter((t) => t.status === status).length}</Badge>
            </div>
            {p.tasks
              .filter((t) => t.status === status)
              .map((t) => (
                <Card key={t.id} className="research-task">
                  <div className="research-inline">
                    <Badge tone={t.priority === 'High' ? 'warning' : 'neutral'}>{t.priority}</Badge>
                  </div>
                  <h3>{t.title}</h3>
                  <p>{t.description}</p>
                  <p className="muted-copy">{t.assignee ? nameOf(p, t.assignee) : 'Unassigned'}</p>
                  {t.experimentId && (
                    <Link
                      className="text-link"
                      href={projectPath(p.id) + '/experiments/' + t.experimentId}
                    >
                      Linked experiment
                    </Link>
                  )}
                  {writable(detail) &&
                    (role === 'lead' || t.assignee === detail.scope.identityId) && (
                      <div className="research-inline">
                        {statuses
                          .filter((s) => s !== status)
                          .map((s) => (
                            <Button
                              key={s}
                              size="sm"
                              variant="secondary"
                              onClick={() => act({ type: 'task-status', id: t.id, status: s })}
                            >
                              Move to {s}
                            </Button>
                          ))}
                      </div>
                    )}
                </Card>
              ))}
            {!p.tasks.some((t) => t.status === status) && <p className="muted-copy">No tasks</p>}
          </section>
        ))}
      </div>
      {writable(detail) && (
        <FormCard
          title="Create task"
          submit="Add task"
          reset
          onSubmit={(d) =>
            act({
              type: 'create-task',
              task: {
                id: idFor(),
                title: value(d, 'title'),
                description: value(d, 'description'),
                priority: value(d, 'priority') as ResearchTask['priority'],
                assignee: value(d, 'assignee'),
                experimentId: value(d, 'experiment'),
              },
            })
          }
        >
          <Text name="title" label="Task title" max={100} />
          <Text name="description" label="Task description" long />
          <div className="contributor-grid two">
            <Choice
              name="priority"
              label="Priority"
              initial="Normal"
              options={['Low', 'Normal', 'High'].map((v) => ({ value: v, label: v }))}
            />
            <Choice
              name="assignee"
              label="Assign to"
              required={false}
              options={[
                { value: '', label: 'Unassigned' },
                ...p.members
                  .filter((m) => canWrite(m.role))
                  .map((m) => ({ value: m.identityId, label: m.name })),
              ]}
            />
          </div>
          <Choice
            name="experiment"
            label="Linked experiment (optional)"
            required={false}
            options={[
              { value: '', label: 'No linked experiment' },
              ...p.experiments.map((e) => ({ value: e.id, label: e.title })),
            ]}
          />
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
export function DiscussionsPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p, role } = detail;
  const { act, feedback } = useProjectActions(detail);
  const post = role !== 'observer' && p.status === 'active';
  return (
    <div className="page-stack">
      <h2>Discussions</h2>
      {p.discussions.length ? (
        p.discussions.map((d) => (
          <Card className="research-form-card" key={d.id}>
            <h3>{d.title}</h3>
            <p className="muted-copy">{nameOf(p, d.author)}</p>
            <p className="research-body">{d.body}</p>
            <div className="research-replies">
              {d.replies.map((r, i) => (
                <div key={i}>
                  <strong>{nameOf(p, r.author)}</strong>
                  <p className="research-body">{r.body}</p>
                </div>
              ))}
            </div>
            {post && (
              <form
                className="contributor-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  if (act({ type: 'reply', id: d.id, body: value(new FormData(f), 'body') }))
                    f.reset();
                }}
              >
                <Text name="body" label={'Reply to ' + d.title} long />
                <Button type="submit" variant="secondary">
                  Post reply
                </Button>
              </form>
            )}
          </Card>
        ))
      ) : (
        <EmptyState
          title="No discussions yet"
          description="Start a project conversation using only fictional research information."
        />
      )}
      {post && (
        <FormCard
          title="Start discussion"
          submit="Post discussion"
          reset
          onSubmit={(data) =>
            act({
              type: 'discussion',
              id: idFor(),
              title: value(data, 'title'),
              body: value(data, 'body'),
            })
          }
        >
          <Text name="title" label="Discussion title" max={100} />
          <Text name="body" label="Message" long />
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
export function DocumentsPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p } = detail;
  const { act, feedback } = useProjectActions(detail);
  return (
    <div className="page-stack">
      <div>
        <h2>Research documents</h2>
        <p className="muted-copy">
          Write notes and preserve prior versions. Text only; no files or datasets are uploaded.
        </p>
      </div>
      {p.documents.length ? (
        p.documents.map((d) => {
          const latest = d.revisions[d.revisions.length - 1];
          return (
            <Card className="research-form-card" key={d.id}>
              <div className="research-inline">
                <h3>{d.title}</h3>
                <Badge>Revision {latest.revision}</Badge>
              </div>
              <p className="muted-copy">Last revised by {nameOf(p, latest.author)}</p>
              <p className="research-body">{latest.body}</p>
              <details>
                <summary>Revision history ({d.revisions.length})</summary>
                <div className="research-replies">
                  {[...d.revisions].reverse().map((r) => (
                    <div key={r.revision}>
                      <strong>
                        Revision {r.revision} · {nameOf(p, r.author)}
                      </strong>
                      <p className="research-body">{r.body}</p>
                    </div>
                  ))}
                </div>
              </details>
              {writable(detail) && (
                <form
                  key={latest.revision}
                  className="contributor-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act({
                      type: 'revise-document',
                      id: d.id,
                      body: value(new FormData(e.currentTarget), 'body'),
                    });
                  }}
                >
                  <Text
                    name="body"
                    label={'Revise ' + d.title}
                    initial={latest.body}
                    long
                    max={5000}
                  />
                  <Button variant="secondary" type="submit">
                    Save revision
                  </Button>
                </form>
              )}
            </Card>
          );
        })
      ) : (
        <EmptyState
          title="No research documents"
          description="Create a fictional research note to get started."
        />
      )}
      {writable(detail) && (
        <FormCard
          title="Create document"
          submit="Create document"
          reset
          onSubmit={(d) =>
            act({ type: 'document', id: idFor(), title: value(d, 'title'), body: value(d, 'body') })
          }
        >
          <Text name="title" label="Document title" max={100} />
          <Text name="body" label="Document text" long max={5000} />
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
export function ActivityPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p } = detail;
  return (
    <section className="contributor-section">
      <h2>Activity</h2>
      {p.activity.length ? (
        <Card>
          <ol className="contributor-timeline">
            {p.activity.map((a, i) => (
              <li key={i}>
                <strong>{a.message}</strong>
                <p>{nameOf(p, a.actor)} · Preview activity</p>
              </li>
            ))}
          </ol>
        </Card>
      ) : (
        <EmptyState title="No activity" description="Project changes will be attributed here." />
      )}
    </section>
  );
}
export function SettingsPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p, role } = detail;
  const { act, feedback } = useProjectActions(detail);
  return (
    <div className="page-stack">
      <Card className="research-form-card">
        <h2>Ownership & visibility</h2>
        <dl className="contributor-details">
          <div>
            <dt>Owning workspace</dt>
            <dd>{p.owner.label}</dd>
          </div>
          <div>
            <dt>Visibility</dt>
            <dd>{visibilityNames[p.visibility]}</dd>
          </div>
          <div>
            <dt>Project role</dt>
            <dd>{roleNames[role]}</dd>
          </div>
          <div>
            <dt>Baseline</dt>
            <dd>
              {p.baseline.label} · v{p.baseline.version}
            </dd>
          </div>
        </dl>
        <p className="muted-copy">
          Ownership, baseline and private visibility cannot be migrated in this preview. Explicit
          project membership is required for internal records.
        </p>
      </Card>
      {role === 'lead' && (
        <FormCard
          title="Project settings"
          submit="Save settings"
          onSubmit={(d) =>
            act({
              type: 'settings',
              visibility: value(d, 'visibility') as typeof p.visibility,
              status: value(d, 'status') as typeof p.status,
              disciplines: disciplines(d),
            })
          }
        >
          <Choice
            name="visibility"
            label="Visibility"
            initial={p.visibility}
            options={(p.visibility === 'private'
              ? ['private']
              : (['public', 'community'] as const)
            ).map((v) => ({ value: v, label: visibilityNames[v as keyof typeof visibilityNames] }))}
          />
          <DisciplineFields initial={p.disciplines} />
          <Choice
            name="status"
            label="Project status"
            initial={p.status}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'archived', label: 'Archived (read-only)' },
            ]}
          />
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
