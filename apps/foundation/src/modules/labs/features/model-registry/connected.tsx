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
  ModelArtifactProgress,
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
          label="Artifact filename"
          required
          maxLength={120}
        />
        <Field id={id + '-format'} label="Artifact format">
          <Select id={id + '-format'} name="artifact_format">
            <option value="safetensors">Safetensors</option>
            <option value="gguf">GGUF</option>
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
          Upload a single Safetensors or GGUF file (up to 32 GiB) after recording the candidate. Its
          independently calculated SHA-256 and byte count must match.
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
            This publishes the independently authorized candidate and its verified artifact
            immediately.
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
function ArtifactPanel({
  version,
  repo,
  task,
  busy,
}: {
  version: ModelVersionRecord;
  repo: ConnectedModelRegistryRepository;
  task: Task;
  busy: boolean;
}) {
  const [progress, setProgress] = useState<ModelArtifactProgress | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const id = useId();
  useEffect(() => {
    let active = true;
    void repo
      .artifact(version.id)
      .then((p) => {
        if (active) setProgress(p);
      })
      .catch(() => {
        if (active) setError('Artifact progress is unavailable.');
      });
    return () => {
      active = false;
    };
  }, [repo, version.id]);
  useEffect(() => {
    if (progress?.state !== 'verifying') return;
    let active = true;
    const timer = window.setInterval(() => {
      void repo
        .artifact(version.id)
        .then((p) => {
          if (active) setProgress(p);
        })
        .catch(() => {
          if (active) setError('Artifact progress is unavailable.');
        });
    }, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [repo, version.id, progress?.state]);
  const refresh = async () => {
    setProgress(await repo.artifact(version.id));
    setError('');
  };
  const upload = async () => {
    if (
      !file ||
      file.name !== version.artifact_name ||
      file.size !== Number(version.artifact_bytes)
    )
      throw new Error('Select the exact filename and byte count recorded for this candidate.');
    const current = await repo.artifact(version.id);
    const size = Number(current.chunk_bytes);
    if (
      !current.available ||
      !['not-uploaded', 'uploading'].includes(current.state) ||
      size !== 4 * 1024 * 1024
    )
      throw new Error('Upload is unavailable for this candidate.');
    // Resume at the server-owned checkpoint; full SHA-256 verification detects an incorrect file.
    for (let index = Number(current.next_chunk); index * size < file.size; index++) {
      await repo.uploadChunk(version.id, index, file.slice(index * size, (index + 1) * size));
      setProgress(await repo.artifact(version.id));
    }
    await refresh();
  };
  return (
    <section className="page-stack" aria-label="Model artifact">
      <h4>Model weights</h4>
      {error && <Alert title="Artifact unavailable">{error}</Alert>}
      {!progress ? (
        <p role="status">Checking artifact status…</p>
      ) : (
        <>
          <p role="status">
            {progress.state === 'not-uploaded' ? 'Not uploaded' : progress.state} ·{' '}
            {Number(progress.uploaded_bytes).toLocaleString()} /{' '}
            {Number(version.artifact_bytes).toLocaleString()} bytes
          </p>
          {!progress.available && (
            <p>Storage is not configured, or this artifact format or size is not supported.</p>
          )}
          {progress.available && ['not-uploaded', 'uploading'].includes(progress.state) && (
            <>
              <Field id={id} label="Select the recorded weight file">
                <input
                  id={id}
                  type="file"
                  accept=".safetensors,.gguf"
                  disabled={busy}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </Field>
              <Button disabled={busy || !file} onClick={() => task(upload)}>
                Upload or resume
              </Button>
            </>
          )}
          {progress.available &&
            progress.uploaded_bytes === version.artifact_bytes &&
            ['uploading', 'verifying'].includes(progress.state) && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  task(async () => {
                    await repo.verifyArtifact(version.id);
                    await refresh();
                  })
                }
              >
                {progress.state === 'verifying'
                  ? 'Retry verification if interrupted'
                  : 'Verify uploaded weights'}
              </Button>
            )}
          {progress.state === 'failed' && (
            <Alert title="Checksum mismatch">
              Create a new candidate with the correct artifact. This version cannot be released.
            </Alert>
          )}
          {progress.state === 'verified' && progress.available && (
            <ReleaseAction version={version} action="submit" repo={repo} task={task} busy={busy} />
          )}
        </>
      )}
      <Button variant="secondary" disabled={busy} onClick={() => task(refresh)}>
        Refresh artifact status
      </Button>
    </section>
  );
}
function VerifiedArtifactReview({
  version,
  repo,
}: {
  version: ModelVersionRecord;
  repo: ConnectedModelRegistryRepository;
}) {
  const [progress, setProgress] = useState<ModelArtifactProgress | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void repo
      .artifact(version.id)
      .then((p) => {
        if (active) setProgress(p);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [repo, version.id]);
  if (error) return <p>Artifact verification status unavailable.</p>;
  if (!progress) return <p role="status">Checking artifact verification…</p>;
  return (
    <section className="page-stack">
      <p>Artifact integrity: {progress.state === 'verified' ? 'Verified' : 'Not verified'}</p>
      {progress.state === 'verified' && progress.available && (
        <ArtifactDownload release={version} repo={repo} publicRelease={false} />
      )}
    </section>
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
  if (own && state.roles.includes('model-author') && v.status === 'draft') return [];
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
                        {p.owner_id === actor &&
                          state.roles.includes('model-author') &&
                          v.status === 'draft' && (
                            <ArtifactPanel version={v} repo={repo} task={task} busy={busy} />
                          )}
                        {v.status !== 'draft' && <VerifiedArtifactReview version={v} repo={repo} />}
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
          Model documentation and verified artifacts will appear after independent authorization.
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
            <dt>{v.artifact_available ? 'Verified SHA-256' : 'Reported SHA-256'}</dt>
            <dd style={{ overflowWrap: 'anywhere' }}>{v.artifact_sha256}</dd>
            <dt>Published</dt>
            <dd>{new Date(v.published_at).toLocaleDateString()}</dd>
          </dl>
          {v.artifact_available ? (
            <ArtifactDownload release={v} repo={repo} publicRelease />
          ) : (
            <p>Verified weights are not available for download.</p>
          )}
          <p>Live inference is not connected.</p>
        </Card>
      ))}
    </div>
  );
}

type SavePicker = (options: { suggestedName: string }) => Promise<{
  createWritable(): Promise<{
    write(data: ArrayBuffer): Promise<void>;
    close(): Promise<void>;
    abort(): Promise<void>;
  }>;
}>;
function ArtifactDownload({
  release,
  repo,
  publicRelease,
}: {
  release: Pick<ModelPublicRelease, 'id' | 'artifact_name' | 'artifact_bytes'>;
  repo: ConnectedModelRegistryRepository;
  publicRelease: boolean;
}) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const supported =
    typeof window !== 'undefined' &&
    typeof (window as Window & { showSaveFilePicker?: SavePicker }).showSaveFilePicker ===
      'function';
  const download = async () => {
    const picker = (window as Window & { showSaveFilePicker?: SavePicker }).showSaveFilePicker;
    if (!picker) return;
    setBusy(true);
    setStatus('');
    try {
      const handle = await picker({ suggestedName: release.artifact_name });
      const writer = await handle.createWritable();
      try {
        const total = Number(release.artifact_bytes);
        const size = 4 * 1024 * 1024;
        for (let index = 0; index * size < total; index++) {
          const { data, sha256 } = await repo.downloadChunk(release.id, index);
          const hash = Array.from(
            new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
            (b) => b.toString(16).padStart(2, '0'),
          ).join('');
          if (hash !== sha256 || data.byteLength !== Math.min(size, total - index * size))
            throw new Error('Chunk integrity check failed.');
          await writer.write(data);
          setStatus(
            'Downloaded ' +
              Math.min(total, (index + 1) * size).toLocaleString() +
              ' of ' +
              total.toLocaleString() +
              ' bytes.',
          );
        }
        await writer.close();
        setStatus('Download complete. Each chunk passed its checksum check.');
      } catch (e) {
        await writer.abort();
        throw e;
      }
    } catch {
      setStatus('Download stopped. Retry or use the command-line verifier.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="page-stack">
      {supported && (
        <Button disabled={busy} onClick={() => void download()}>
          {busy ? 'Downloading…' : 'Download verified weights'}
        </Button>
      )}
      {publicRelease ? (
        <>
          <p>
            {supported
              ? 'For an independent full-file checksum or resumable download, use the command-line verifier.'
              : 'Use the command-line verifier for a resumable download with full-file checksum verification.'}
          </p>
          <a
            className="text-link"
            href="https://github.com/clothme-io/Neumae_AI/blob/main/backend/scripts/download-model-artifact.py"
          >
            Command-line verifier
          </a>
          <p>
            <code style={{ overflowWrap: 'anywhere' }}>Model version ID: {release.id}</code>
          </p>
        </>
      ) : (
        !supported && (
          <p>
            Open this page in a browser supporting direct file saving to download private weights.
          </p>
        )
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
