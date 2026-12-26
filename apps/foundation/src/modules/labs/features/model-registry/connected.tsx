'use client';
import { useEffect, useState, useRef, useId, type FormEvent } from 'react';
import Link from 'next/link';
import { Alert, Button, Card, Field, Select, TextField, Textarea, Badge } from '@neumae/ui';
import type {
  ModelRegistryState,
  ModelProjectRecord,
  ModelReleaseAction,
  ModelVersionRecord,
  ModelVersionInput,
  ModelPublicRelease,
} from '@neumae/contracts';
import type { ConnectedModelRegistryRepository } from '../../application/ports/connected-model-registry';
import { useConnectedAccount } from '@neumae/account/tenancy';
type Task = (fn: () => Promise<void>) => void;
const val = (data: FormData, key: string) => String(data.get(key) ?? '');
function form(e: FormEvent<HTMLFormElement>, task: Task, fn: (data: FormData) => Promise<void>) {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  task(() => fn(data));
}
function NewProject({
  repo,
  task,
  busy,
}: {
  repo: ConnectedModelRegistryRepository;
  task: Task;
  busy: boolean;
}) {
  const id = useId();
  return (
    <Card>
      <h2>Register a model project</h2>
      <form
        className="onboard-form"
        onSubmit={(e) =>
          form(e, task, (d) =>
            repo.createProject({
              id: crypto.randomUUID(),
              name: val(d, 'name'),
              summary: val(d, 'summary'),
            }),
          )
        }
      >
        <TextField
          id={id + '-name'}
          name="name"
          label="Model name"
          required
          minLength={2}
          maxLength={80}
        />
        <Field id={id + '-summary'} label="Project summary">
          <Textarea id={id + '-summary'} name="summary" required minLength={3} maxLength={600} />
        </Field>
        <Button type="submit" disabled={busy}>
          Register project
        </Button>
      </form>
    </Card>
  );
}
function Candidate({
  project,
  repo,
  task,
  busy,
}: {
  project: ModelProjectRecord;
  repo: ConnectedModelRegistryRepository;
  task: Task;
  busy: boolean;
}) {
  const id = useId();
  return (
    <details>
      <summary>Record a new candidate version</summary>
      <form
        className="onboard-form"
        onSubmit={(e) =>
          form(e, task, (d) =>
            repo.createVersion(project.id, {
              id: crypto.randomUUID(),
              version: val(d, 'version'),
              card: val(d, 'card'),
              license: val(d, 'license'),
              intended_use: val(d, 'intended_use'),
              limitations: val(d, 'limitations'),
              evaluation: val(d, 'evaluation'),
              artifact_name: val(d, 'artifact_name'),
              artifact_format: val(d, 'artifact_format') as ModelVersionInput['artifact_format'],
              artifact_sha256: val(d, 'artifact_sha256'),
              artifact_bytes: val(d, 'artifact_bytes'),
            }),
          )
        }
      >
        <p>
          Candidate documentation and artifact manifest are immutable once recorded. Do not enter
          private data or credentials; these fields will be public if released.
        </p>
        <TextField id={id + '-version'} name="version" label="Version" required maxLength={48} />
        <TextField
          id={id + '-license'}
          name="license"
          label="Approved license identifier"
          required
          minLength={3}
          maxLength={100}
        />
        {(
          [
            ['card', 'Model card', 1000],
            ['intended_use', 'Intended use', 600],
            ['limitations', 'Known limitations', 600],
            ['evaluation', 'Evaluation evidence summary', 1000],
          ] as const
        ).map(([key, label, max]) => (
          <Field key={key} id={id + key} label={label}>
            <Textarea id={id + key} name={key} required minLength={3} maxLength={max} />
          </Field>
        ))}
        <TextField
          id={id + '-file'}
          name="artifact_name"
          label="Artifact or manifest filename"
          required
          maxLength={120}
        />
        <Field id={id + '-format'} label="Artifact format">
          <Select id={id + '-format'} name="artifact_format">
            <option value="safetensors">Safetensors</option>
            <option value="gguf">GGUF</option>
            <option value="manifest">Multi-file manifest</option>
          </Select>
        </Field>
        <TextField
          id={id + '-digest'}
          name="artifact_sha256"
          label="SHA-256 checksum"
          required
          minLength={64}
          maxLength={64}
          pattern="[a-f0-9]{64}"
        />
        <TextField
          id={id + '-bytes'}
          name="artifact_bytes"
          label="Artifact size in bytes"
          inputMode="numeric"
          required
          pattern="[1-9][0-9]{0,17}"
        />
        <p>
          Metadata only. Weight uploads, checksum computation, storage and downloads are not
          connected.
        </p>
        <Button type="submit" disabled={busy}>
          Record candidate
        </Button>
      </form>
    </details>
  );
}
function ReleaseAction({
  version,
  action,
  repo,
  task,
  busy,
}: {
  version: ModelVersionRecord;
  action: ModelReleaseAction['action'];
  repo: ConnectedModelRegistryRepository;
  task: Task;
  busy: boolean;
}) {
  const id = useId();
  return (
    <details>
      <summary>{action}</summary>
      <form
        className="onboard-form"
        onSubmit={(e) =>
          form(e, task, (d) => repo.action(version.id, { action, reason: val(d, 'reason') }))
        }
      >
        <Field id={id} label="Decision rationale and evidence">
          <Textarea id={id} name="reason" required minLength={3} maxLength={600} />
        </Field>
        {action === 'publish' && (
          <p>
            This publishes the candidate documentation and reported artifact checksum immediately,
            but does not upload or serve model weights.
          </p>
        )}
        <Button
          type="submit"
          variant={action === 'publish' ? 'primary' : 'secondary'}
          disabled={busy}
        >
          Confirm {action}
        </Button>
      </form>
    </details>
  );
}
function permitted(
  state: ModelRegistryState,
  p: ModelProjectRecord,
  v: ModelVersionRecord,
  actor: string,
): ModelReleaseAction['action'][] {
  const own = p.owner_id === actor;
  const review = state.roles.includes('model-reviewer');
  const release = state.roles.includes('model-releaser');
  const independent = !own && v.reviewer_id !== actor;
  if (own && state.roles.includes('model-author') && v.status === 'draft') return ['submit'];
  if (!own && review && v.status === 'submitted') return ['recommend', 'reject'];
  if (independent && release && v.status === 'recommended') return ['approve', 'reject'];
  if (independent && release && v.status === 'approved') return ['publish'];
  if (!own && release && v.status === 'published') return ['withdraw'];
  return [];
}
function ManagementSession({
  repo,
  actor,
}: {
  repo: ConnectedModelRegistryRepository;
  actor: string;
}) {
  const [state, setState] = useState<ModelRegistryState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  useEffect(() => {
    let active = true;
    void repo
      .state()
      .then((s) => {
        if (active) setState(s);
      })
      .catch(() => {
        if (active) setError('The model registry is unavailable.');
      });
    return () => {
      active = false;
    };
  }, [repo]);
  const task: Task = (f) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    void (async () => {
      try {
        await f();
        setState(await repo.state());
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Request failed.');
      } finally {
        running.current = false;
        setBusy(false);
      }
    })();
  };
  return (
    <section className="page-stack">
      <div>
        <h1>Model registry & releases</h1>
        <p>
          Foundation model development, immutable candidates and independent release authorization.
        </p>
        <Link className="text-link" href="/?tab=models">
          Public model registry
        </Link>
      </div>
      {error && (
        <Alert title="Model registry request unavailable">
          {error}{' '}
          <Button variant="secondary" disabled={busy} onClick={() => task(async () => {})}>
            Refresh
          </Button>
        </Alert>
      )}
      {!state && !error && <p role="status">Loading registry…</p>}
      {state && (
        <>
          {state.roles.length === 0 ? (
            <Card>
              <h2>Model registry management</h2>
              <p>
                Model authors, independent reviewers and release authorities need a Foundation
                governance grant and strong authentication. Contributor admission does not grant
                this authority.
              </p>
            </Card>
          ) : (
            <>
              {state.roles.includes('model-author') && (
                <NewProject repo={repo} busy={busy} task={task} />
              )}
              {state.projects.length === 0 && (
                <Card>
                  <p>No model projects available.</p>
                </Card>
              )}
              {state.projects.map((p) => (
                <Card key={p.id}>
                  <h2>{p.name}</h2>
                  <p>{p.summary}</p>
                  {p.owner_id === actor && state.roles.includes('model-author') && (
                    <Candidate project={p} repo={repo} busy={busy} task={task} />
                  )}
                  {state.versions
                    .filter((v) => v.model_id === p.id)
                    .map((v) => (
                      <Card key={v.id}>
                        <h3>
                          {v.version} <Badge>{v.status}</Badge>
                        </h3>
                        <p>{v.card}</p>
                        <dl>
                          <dt>License</dt>
                          <dd>{v.license}</dd>
                          <dt>Intended use</dt>
                          <dd>{v.intended_use}</dd>
                          <dt>Limitations</dt>
                          <dd>{v.limitations}</dd>
                          <dt>Evaluation</dt>
                          <dd>{v.evaluation}</dd>
                          <dt>Artifact</dt>
                          <dd>
                            {v.artifact_name} · {v.artifact_bytes} bytes
                          </dd>
                          <dt>Reported SHA-256</dt>
                          <dd style={{ overflowWrap: 'anywhere' }}>{v.artifact_sha256}</dd>
                        </dl>
                        {permitted(state, p, v, actor).map((action) => (
                          <ReleaseAction
                            key={action}
                            action={action}
                            version={v}
                            repo={repo}
                            task={task}
                            busy={busy}
                          />
                        ))}
                        {state.events
                          .filter((e) => e.version_id === v.id)
                          .map((e, i) => (
                            <p key={i}>
                              <strong>{e.action}</strong> · {e.reason}
                            </p>
                          ))}
                      </Card>
                    ))}
                </Card>
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
export function ConnectedModelManagementView({ repo }: { repo: ConnectedModelRegistryRepository }) {
  const account = useConnectedAccount();
  const actor = account?.state.status === 'ready' ? account.state.account.identity.id : '';
  return actor ? <ManagementSession key={actor} repo={repo} actor={actor} /> : null;
}
export function ConnectedPublicModelsView({
  repo,
  summary = false,
}: {
  repo: ConnectedModelRegistryRepository;
  summary?: boolean;
}) {
  const [state, setState] = useState<{
    items: readonly ModelPublicRelease[];
    error: boolean;
  } | null>(null);
  useEffect(() => {
    let active = true;
    void repo
      .registry()
      .then((items) => {
        if (active) setState({ items, error: false });
      })
      .catch(() => {
        if (active) setState({ items: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [repo]);
  if (!state) return <p role="status">Loading model releases…</p>;
  if (state.error)
    return <Alert title="Release registry unavailable">Please try again later.</Alert>;
  if (!state.items.length)
    return (
      <>
        <strong>
          {summary
            ? 'No public releases yet.'
            : 'Our first frontier language model is under development.'}
        </strong>
        <p>
          Model documentation and reported artifact manifests will appear after independent
          authorization.
        </p>
      </>
    );
  if (summary)
    return (
      <>
        <strong>
          {state.items[0]!.name} · {state.items[0]!.version}
        </strong>
        <p>Published {new Date(state.items[0]!.published_at).toLocaleDateString()}</p>
      </>
    );
  return (
    <div className="page-stack">
      {state.items.map((v) => (
        <Card key={v.id}>
          <h3>
            {v.name} · {v.version}
          </h3>
          <p>{v.summary}</p>
          <Badge tone="success">Published</Badge>
          <p>{v.card}</p>
          <dl>
            <dt>License</dt>
            <dd>{v.license}</dd>
            <dt>Intended use</dt>
            <dd>{v.intended_use}</dd>
            <dt>Limitations</dt>
            <dd>{v.limitations}</dd>
            <dt>Evaluation summary</dt>
            <dd>{v.evaluation}</dd>
            <dt>Artifact manifest</dt>
            <dd>
              {v.artifact_name} · {v.artifact_format} · {v.artifact_bytes} bytes
            </dd>
            <dt>Reported SHA-256</dt>
            <dd style={{ overflowWrap: 'anywhere' }}>{v.artifact_sha256}</dd>
            <dt>Published</dt>
            <dd>{new Date(v.published_at).toLocaleDateString()}</dd>
          </dl>
          <p>Weight download and inference are not connected.</p>
        </Card>
      ))}
    </div>
  );
}
