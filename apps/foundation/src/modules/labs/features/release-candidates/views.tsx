'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  GitPullRequest,
  LockKeyhole,
  PackageCheck,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { Alert, Badge, Card, EmptyState, Field, Select, TextField, buttonClass } from '@neumae/ui';
import { productName } from '@neumae/brand';
import {
  releaseChecks,
  candidateStages,
  type ReleaseCandidate,
  type ReleaseCheck,
  type RegressionScenario,
} from '@neumae/contracts';
import {
  Choice,
  FeedbackNotice,
  FormCard,
  Text,
  useFeedback,
  value,
} from '@/components/preview-form';
import {
  candidateActions,
  candidatePath,
  comparisonFor,
  metricPass,
  roleLabel,
  sourceCurrent,
} from '../../domain/release-candidates';
import { useReleaseCandidates } from './context';

const tone = (stage: ReleaseCandidate['stage']) =>
  stage === 'Authorization simulated'
    ? ('success' as const)
    : stage === 'Changes required' || stage === 'Held'
      ? ('warning' as const)
      : stage === 'Draft'
        ? ('neutral' as const)
        : ('info' as const);
function Notice() {
  return (
    <Alert title="Release management preview">
      All candidates, comparisons and decisions are fictional. No model weights, training, actual
      committee authorization, publication, deployment or payments occur.
    </Alert>
  );
}
function Unavailable() {
  return (
    <EmptyState
      title="Release management unavailable"
      description="A separate demo release role in its personal workspace is required. Contributor membership and tenant ownership alone do not grant release access."
      action={
        <Link className={buttonClass('secondary')} href="/labs/models">
          Explore public model registry
        </Link>
      }
    />
  );
}
const personNames: Record<string, string> = {
  casey: 'Casey Chen',
  jordan: 'Jordan Lee',
  riley: 'Riley Park',
  morgan: 'Morgan Ellis',
};
const person = (id: string) => personNames[id] ?? 'Contributor';
function CandidateLink({ candidate }: { candidate: ReleaseCandidate }) {
  return (
    <Link className="proposal-row candidate-entry" href={candidatePath + '/' + candidate.id}>
      <span className="proposal-row-icon">
        <PackageCheck size={21} />
      </span>
      <div className="proposal-row-main">
        <div className="release-tags">
          <span className="code-label">{candidate.id}</span>
          <Badge>
            {candidate.sources.length} improvement{candidate.sources.length === 1 ? '' : 's'}
          </Badge>
        </div>
        <h3>
          {candidate.baseline.label} · v{candidate.version}
        </h3>
        <p className="muted-copy">
          Baseline v{candidate.baseline.version} · {person(candidate.integrationOwnerId)}
        </p>
      </div>
      <Badge tone={tone(candidate.stage)}>{candidate.stage}</Badge>
    </Link>
  );
}
export function ReleaseDirectory() {
  const { role, records, sources } = useReleaseCandidates();
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('All');
  if (!role) return <Unavailable />;
  const filtered = records.filter(
    (r) =>
      (stage === 'All' || r.stage === stage) &&
      (r.id + ' ' + r.baseline.label + ' ' + r.version)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="page-stack contributor-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">{productName('labs')} / Models</p>
          <h1>Release management</h1>
          <p className="lead">
            Prepare integrated model candidates, check regressions and document release readiness.
          </p>
        </div>
        {role === 'integration' && (
          <Link className={buttonClass()} href={candidatePath + '/new'}>
            <Plus size={16} /> New candidate
          </Link>
        )}
      </header>
      <Notice />
      <Card className="candidate-role-card">
        <ShieldCheck size={20} />
        <div>
          <strong>{roleLabel[role]}</strong>
          <p className="muted-copy">
            Illustrative grant for this session. Official authority and committee membership are not
            connected.
          </p>
        </div>
      </Card>
      <div className="candidate-metrics">
        {[
          ['Release candidates', records.length],
          [
            'Independent evaluation',
            records.filter((r) => r.stage === 'Independent evaluation').length,
          ],
          [
            'Awaiting release review',
            records.filter((r) => r.stage === 'Awaiting release review').length,
          ],
          ['Official releases', 0],
        ].map(([l, n]) => (
          <Card className="candidate-metric" key={l}>
            <span>{l}</span>
            <strong>{n}</strong>
          </Card>
        ))}
      </div>
      <section className="page-stack">
        <div className="candidate-section-heading">
          <h2>Release candidates</h2>
          <Link className="text-link" href="/labs/models">
            Model registry
          </Link>
        </div>
        <div className="candidate-filters">
          <TextField
            id="candidate-search"
            label="Search candidates"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Model, version or candidate ID"
          />
          <Field label="Candidate stage" id="candidate-stage">
            <Select id="candidate-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="All">All stages</option>
              {candidateStages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </div>
        {filtered.length ? (
          <Card className="candidate-list">
            {filtered.map((r) => (
              <CandidateLink key={r.id} candidate={r} />
            ))}
          </Card>
        ) : (
          <EmptyState
            title="No matching candidates"
            description="Change the filters to find a candidate."
          />
        )}
      </section>
      {role !== 'release-review' && (
        <section className="page-stack">
          <h2>Recommended improvements</h2>
          <p className="muted-copy">
            Only community-shared model changes with a positive validated experiment and a complete
            independent recommendation can enter integration.
          </p>
          {sources.length ? (
            <Card className="candidate-list">
              {sources.map((s) => (
                <div key={s.proposalId} className="candidate-source-row">
                  <GitPullRequest size={19} />
                  <div>
                    <Link className="text-link" href={'/labs/proposals/' + s.proposalId}>
                      {s.title}
                    </Link>
                    <p className="muted-copy">
                      {s.proposalId} · Revision {s.revision} · {s.baseline.label} v
                      {s.baseline.version}
                    </p>
                  </div>
                  {role === 'integration' ? (
                    <Link
                      className={buttonClass('secondary')}
                      href={candidatePath + '/new?proposal=' + encodeURIComponent(s.proposalId)}
                    >
                      Prepare candidate
                    </Link>
                  ) : (
                    <Badge tone="success">Eligible</Badge>
                  )}
                </div>
              ))}
            </Card>
          ) : (
            <EmptyState
              title="No eligible recommendations"
              description="Complete a positive independent experiment and scientific proposal review first."
              action={
                <Link className={buttonClass('secondary')} href="/labs/proposals">
                  Browse proposals
                </Link>
              }
            />
          )}
        </section>
      )}
    </div>
  );
}

export function NewReleaseCandidate({ proposalId = '' }: { proposalId?: string }) {
  const { env, role, sources, dispatch } = useReleaseCandidates();
  const router = useRouter();
  const { feedback, report } = useFeedback();
  const [selected, setSelected] = useState<string[]>(
    sources.some((s) => s.proposalId === proposalId) ? [proposalId] : [],
  );
  const picked = sources.filter((s) => selected.includes(s.proposalId));
  const baseline = picked[0]?.baseline;
  if (role !== 'integration' || !env.actor.active) return <Unavailable />;
  return (
    <div className="page-stack">
      <Link className="text-link back-link" href={candidatePath}>
        <ArrowLeft size={16} /> Release management
      </Link>
      <header className="page-heading">
        <div>
          <h1>New release candidate</h1>
          <p className="lead">
            Pin recommended improvements to a shared baseline and prepare an integration dossier.
          </p>
        </div>
      </header>
      <Notice />
      <div className="proposal-detail-layout">
        <FormCard
          title="Candidate definition"
          submit="Create release candidate draft"
          onSubmit={(d) => {
            const r = dispatch({
              type: 'create',
              scope: env.actor.active!,
              id: 'RC-LOCAL-' + crypto.randomUUID().slice(0, 8),
              version: value(d, 'version'),
              sourceIds: selected,
              integrationPlan: value(d, 'plan'),
              rollbackPlan: value(d, 'rollback'),
            });
            const ok = report(r);
            if (r.ok) router.push(candidatePath + '/' + r.id);
            return ok;
          }}
        >
          <fieldset className="candidate-fieldset">
            <legend>Recommended improvements</legend>
            {sources.length ? (
              sources.map((s) => {
                const incompatible =
                  !!baseline &&
                  (baseline.id !== s.baseline.id || baseline.version !== s.baseline.version);
                return (
                  <label key={s.proposalId} className="candidate-check">
                    <input
                      type="checkbox"
                      checked={selected.includes(s.proposalId)}
                      disabled={incompatible}
                      onChange={(e) =>
                        setSelected((old) =>
                          e.target.checked
                            ? [...old, s.proposalId]
                            : old.filter((id) => id !== s.proposalId),
                        )
                      }
                    />
                    <span>
                      <strong>{s.title}</strong>
                      <small>
                        {s.proposalId} · Revision {s.revision} · {s.baseline.label} v
                        {s.baseline.version}
                      </small>
                    </span>
                  </label>
                );
              })
            ) : (
              <p className="muted-copy">No eligible recommendations in this context.</p>
            )}
          </fieldset>
          <Text name="version" label="Candidate version" initial="0.3-rc.1" max={64} />
          <Text name="plan" label="Integration plan" long />
          <Text name="rollback" label="Checkpoint retention and rollback plan" long />
          <FeedbackNotice feedback={feedback} />
        </FormCard>
        <aside className="proposal-aside">
          <Card className="research-form-card">
            <h2>Pinned baseline</h2>
            {baseline ? (
              <>
                <strong>
                  {baseline.label} · v{baseline.version}
                </strong>
                <Link
                  className="text-link"
                  href={'/labs/models/' + baseline.id + '?version=' + baseline.version}
                >
                  Inspect model documentation
                </Link>
              </>
            ) : (
              <p>Select an improvement.</p>
            )}
            <p className="muted-copy">
              Use a new candidate version, not the baseline version. All selected improvements must
              use the exact same model and baseline version.
            </p>
          </Card>
          <Card className="research-form-card">
            <h2>Required review</h2>
            <p>
              Integration is not release approval. Independent evaluation must inspect the combined
              candidate, and release review must be separate.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
function Comparison({ metrics }: { metrics: ReturnType<typeof comparisonFor> }) {
  return (
    <div className="candidate-comparisons">
      {metrics.map((m) => (
        <div key={m.name} className="candidate-metric-row">
          <div className="candidate-metric-heading">
            <strong>{m.name}</strong>
            <Badge tone={metricPass(m) ? 'success' : 'danger'}>
              {metricPass(m) ? 'Within limit' : 'Regression'}
            </Badge>
          </div>
          <div className="candidate-values">
            <div>
              <span>Baseline</span>
              <strong>
                {m.baseline} {m.unit}
              </strong>
            </div>
            <div>
              <span>Candidate</span>
              <strong>
                {m.candidate} {m.unit}
              </strong>
            </div>
            <div>
              <span>Allowed regression</span>
              <strong>
                {m.allowedRegression} {m.unit === '%' ? 'pp' : m.unit}
              </strong>
            </div>
          </div>
          <div className="candidate-comparison-bars" aria-hidden="true">
            <div style={{ width: (m.baseline / Math.max(m.baseline, m.candidate)) * 100 + '%' }} />
            <div
              style={{ width: (m.candidate / Math.max(m.baseline, m.candidate)) * 100 + '%' }}
              className={metricPass(m) ? 'comparison-pass' : 'comparison-fail'}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
function Actions({ c }: { c: ReleaseCandidate }) {
  const { env, role, dispatch } = useReleaseCandidates();
  const { report, feedback } = useFeedback();
  const [scenario, setScenario] = useState<RegressionScenario>('within-limits');
  const [checks, setChecks] = useState<ReleaseCheck[]>([]);
  const actions = candidateActions(env, c);
  const scope = env.actor.active!;
  if (actions.submit)
    return (
      <FormCard
        title="Submit for independent evaluation"
        submit="Submit candidate for evaluation"
        onSubmit={(d) =>
          report(dispatch({ type: 'submit', scope, id: c.id, note: value(d, 'note') }))
        }
      >
        <p className="muted-copy">
          Record a fictional integration handoff; no code or weights are modified.
        </p>
        <Text name="note" label="Integration rationale" long />
        <FeedbackNotice feedback={feedback} />
      </FormCard>
    );
  if (actions.evaluate)
    return (
      <FormCard
        title="Independent integrated evaluation"
        submit="Record integrated evaluation"
        onSubmit={(d) =>
          report(
            dispatch({
              type: 'evaluate',
              scope,
              id: c.id,
              scenario,
              checks,
              note: value(d, 'note'),
            }),
          )
        }
      >
        <Field id="regression-scenario" label="Synthetic comparison scenario">
          <Select
            id="regression-scenario"
            value={scenario}
            onChange={(e) => setScenario(e.target.value as RegressionScenario)}
          >
            <option value="within-limits">Within example limits</option>
            <option value="regression">Regression detected</option>
          </Select>
        </Field>
        <Comparison metrics={comparisonFor(scenario)} />
        <fieldset className="candidate-fieldset">
          <legend>Integrated review checklist</legend>
          {releaseChecks.map((check) => (
            <label className="candidate-check" key={check}>
              <input
                type="checkbox"
                checked={checks.includes(check)}
                onChange={(e) =>
                  setChecks((old) =>
                    e.target.checked ? [...old, check] : old.filter((x) => x !== check),
                  )
                }
              />
              {check}
            </label>
          ))}
        </fieldset>
        <Text name="note" label="Evaluation rationale" long />
        <FeedbackNotice feedback={feedback} />
      </FormCard>
    );
  if (actions.decide)
    return (
      <FormCard
        title="Separate release review"
        submit="Record preview release decision"
        onSubmit={(d) =>
          report(
            dispatch({
              type: 'decide',
              scope,
              id: c.id,
              outcome: value(d, 'outcome') === 'hold' ? 'hold' : 'authorize-preview',
              note: value(d, 'note'),
            }),
          )
        }
      >
        <Alert tone="warning" title="Exercise only">
          This is not a committee vote, license grant or permission to publish.
        </Alert>
        <Choice
          name="outcome"
          label="Preview decision"
          options={[
            { value: 'hold', label: 'Hold candidate' },
            { value: 'authorize-preview', label: 'Simulate authorization' },
          ]}
        />
        <Text name="note" label="Release decision rationale" long />
        <FeedbackNotice feedback={feedback} />
      </FormCard>
    );
  return (
    <Card className="research-form-card">
      <h2>Review actions</h2>
      {c.stage === 'Changes required' ? (
        <>
          <Alert tone="warning" announce title="Candidate blocked by regression">
            Prepare a different candidate version and evaluate it independently.
          </Alert>
          {role === 'integration' && (
            <Link className={buttonClass('secondary')} href={candidatePath + '/new'}>
              Prepare another candidate
            </Link>
          )}
        </>
      ) : c.stage === 'Authorization simulated' ? (
        <Alert tone="success" announce title="Authorization exercise recorded">
          Actual release remains locked.
        </Alert>
      ) : c.stage === 'Held' ? (
        <Alert tone="warning" announce title="Release held">
          A separate new candidate and review are required.
        </Alert>
      ) : (
        <p className="muted-copy">
          {role !== 'release-review' && !sourceCurrent(c, env.sources)
            ? 'Pinned recommendation evidence is no longer eligible in this context.'
            : 'This step belongs to a different preview role.'}
        </p>
      )}
      {['Independent evaluation', 'Awaiting release review'].includes(c.stage) && (
        <FeedbackNotice feedback={feedback} />
      )}
    </Card>
  );
}
export function ReleaseCandidateDetail({ id }: { id: string }) {
  const { role, detail, env } = useReleaseCandidates();
  const c = detail(id);
  if (!role || !c) return <Unavailable />;
  const checked = c.evaluation?.checks ?? [];
  return (
    <div className="page-stack">
      <Link className="text-link back-link" href={candidatePath}>
        <ArrowLeft size={16} /> Release management
      </Link>
      <header className="page-heading">
        <div>
          <div className="release-tags">
            <span className="code-label">{c.id}</span>
            <Badge tone={tone(c.stage)}>{c.stage}</Badge>
            <Badge tone="warning">Not released</Badge>
          </div>
          <h1>
            {c.baseline.label} · v{c.version}
          </h1>
          <p className="lead">
            Integrated candidate · Baseline v{c.baseline.version} · {c.sources.length} selected
            improvement{c.sources.length === 1 ? '' : 's'}
          </p>
        </div>
        <Link
          className={buttonClass('secondary')}
          href={'/labs/models/' + c.baseline.id + '?version=' + c.baseline.version}
        >
          Baseline documentation
        </Link>
      </header>
      <Notice />
      <Card className="research-form-card">
        <h2>Release pathway</h2>
        <div className="candidate-pathway">
          {[
            ['Integration', c.stage === 'Draft' ? 'Current' : 'Recorded'],
            [
              'Independent evaluation',
              c.evaluation
                ? 'Recorded'
                : c.stage === 'Independent evaluation'
                  ? 'Current'
                  : 'Pending',
            ],
            [
              'Release review',
              c.decision
                ? 'Recorded'
                : c.stage === 'Awaiting release review'
                  ? 'Current'
                  : 'Pending',
            ],
            ['Publication', 'Locked'],
          ].map(([label, status]) => (
            <div key={label} className="candidate-path-step">
              {status === 'Locked' ? (
                <LockKeyhole size={18} />
              ) : status === 'Recorded' ? (
                <CheckCircle2 size={18} />
              ) : (
                <PackageCheck size={18} />
              )}
              <div>
                <strong>{label}</strong>
                <span>{status}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="proposal-detail-layout candidate-detail-layout">
        <div className="page-stack">
          <Actions c={c} />
          {c.evaluation && (
            <Card className="research-form-card">
              <h2>Recorded comparison</h2>
              <p className="muted-copy">
                Invented values and limits for the UI exercise; no benchmark is measured.
              </p>
              <Comparison metrics={c.evaluation.metrics} />
              <h3>Evaluator: {person(c.evaluation.reviewerId)}</h3>
              <p>{c.evaluation.note}</p>
            </Card>
          )}
          <Card className="research-form-card">
            <h2>Included improvements</h2>
            {c.sources.map((s) => (
              <section className="candidate-source-detail" key={s.proposalId}>
                <div className="release-tags">
                  <Badge>
                    {s.proposalId} · r{s.revision}
                  </Badge>
                  <Badge tone="success">Pinned recommendation</Badge>
                </div>
                <h3>{s.title}</h3>
                <p className="muted-copy">
                  Author: {s.authorName} · Scientific reviewer: {person(s.scientificReviewerId)}
                </p>
                <p className="muted-copy">
                  Contributors:{' '}
                  {s.contributorIds
                    .map((id) => (id === s.authorId ? s.authorName : person(id)))
                    .join(', ')}
                </p>
                <p className="muted-copy">
                  {s.datasetVersion
                    ? 'Dataset pin: ' + s.datasetVersion.label
                    : 'Synthetic experiment metadata only; no dataset artifact attached.'}
                </p>
                {role !== 'release-review' &&
                  env.sources.some((a) => a.proposalId === s.proposalId) && (
                    <div className="candidate-source-links">
                      <Link className="text-link" href={'/labs/proposals/' + s.proposalId}>
                        View proposal
                      </Link>
                      <Link
                        className="text-link"
                        href={'/labs/research/' + s.projectId + '/experiments/' + s.experimentId}
                      >
                        Inspect evidence
                      </Link>
                    </div>
                  )}
              </section>
            ))}
            <p className="muted-copy">Attribution does not create a funded reward entitlement.</p>
          </Card>
          <Card className="research-form-card">
            <h2>Integration & rollback</h2>
            <h3>Integration plan</h3>
            <p>{c.integrationPlan}</p>
            <h3>Checkpoint retention and rollback plan</h3>
            <p>{c.rollbackPlan}</p>
            <p className="muted-copy">No artifacts or checkpoints are created or accessed.</p>
          </Card>
        </div>
        <aside className="proposal-aside">
          <Card className="research-form-card">
            <h2>Release gates</h2>
            {releaseChecks.map((check) => (
              <div className="candidate-gate" key={check}>
                <span>{check}</span>
                {check === 'Regression and compatibility' && c.stage === 'Changes required' ? (
                  <Badge tone="danger">Blocked</Badge>
                ) : (
                  <Badge tone={checked.includes(check) ? 'success' : 'neutral'}>
                    {checked.includes(check) ? 'Reviewed' : 'Pending'}
                  </Badge>
                )}
              </div>
            ))}
            <div className="candidate-gate">
              <span>Official authorization</span>
              <Badge tone="warning">Pending</Badge>
            </div>
            <div className="candidate-gate">
              <span>Registry publication</span>
              <Badge tone="warning">Locked</Badge>
            </div>
          </Card>
          <Card className="research-form-card">
            <h2>Decision history</h2>
            {c.history.map((h, i) => (
              <div className="candidate-history" key={i}>
                <strong>{h.stage}</strong>
                <small>{person(h.actorId)}</small>
                <p>{h.note}</p>
              </div>
            ))}
          </Card>
        </aside>
      </div>
    </div>
  );
}
