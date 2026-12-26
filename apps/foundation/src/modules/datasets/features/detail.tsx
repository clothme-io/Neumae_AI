'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, Database, FileText, GitBranch, ShieldCheck, UsersRound } from 'lucide-react';
import {
  Alert,
  Badge,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Input,
  Select,
  buttonClass,
} from '@neumae/ui';
import { Choice, Text, FormCard, FeedbackNotice, idFor, value } from '@/components/preview-form';
import type { DatasetDetail } from '../application/ports/dataset-repository';
import { useLabels, versionLabel, visibilityLabels } from '../domain/dataset';
import { useDatasets } from './context';
import {
  basePath,
  datasetPath,
  DatasetBadges,
  DatasetDenied,
  DatasetNotice,
  Status,
  useDatasetActions,
} from './shared';
import { ContributionCard, ImportPanel, Studio } from './studio';

const sectionNames = [
  'Overview',
  'Records',
  'Studio',
  'Import',
  'Versions',
  'Quality',
  'Settings',
] as const;
export function DatasetPage({ id, section = 'overview' }: { id: string; section?: string }) {
  const { detail } = useDatasets();
  const d = detail(id);
  if (!d || !sectionNames.some((s) => s.toLowerCase() === section))
    return (
      <div className="page-stack">
        <h1>Dataset unavailable</h1>
        <DatasetDenied />
      </div>
    );
  const allowed = sectionNames.filter(
    (s) =>
      s === 'Overview' ||
      s === 'Records' ||
      s === 'Versions' ||
      (s === 'Studio' && !!d.role) ||
      (s === 'Import' && d.canContribute) ||
      (s === 'Quality' && !!d.role) ||
      (s === 'Settings' && d.canManage),
  );
  if (!allowed.some((s) => s.toLowerCase() === section))
    return (
      <div className="page-stack">
        <h1>Dataset section unavailable</h1>
        <DatasetDenied />
      </div>
    );
  const base = datasetPath(id);
  return (
    <div className="page-stack research-page">
      <Link className="research-inline text-link" href={basePath}>
        <ArrowLeft size={16} /> Datasets
      </Link>
      <div className="page-heading">
        <div>
          <DatasetBadges d={d.summary} />
          <h1>{d.summary.name}</h1>
          <p className="lead">{d.summary.description}</p>
        </div>
        {d.canContribute && (
          <Link className={buttonClass()} href={base + '/studio'}>
            Contribute knowledge
          </Link>
        )}
      </div>
      <DatasetNotice />
      <div className="research-context">
        <span>
          Owner: <strong>{d.ownerLabel}</strong>
        </span>
        <span>
          Category: <strong>{d.summary.category}</strong>
        </span>
        <span>
          Language: <strong>{d.summary.language}</strong>
        </span>
        <span>
          Role: <strong>{d.role ?? 'Public visitor'}</strong>
        </span>
      </div>
      <nav className="research-tabs" aria-label="Dataset sections">
        {allowed.map((s) => (
          <Link
            key={s}
            className={'research-tab' + (s.toLowerCase() === section ? ' active' : '')}
            aria-current={s.toLowerCase() === section ? 'page' : undefined}
            href={s === 'Overview' ? base : base + '/' + s.toLowerCase()}
          >
            {s === 'Studio' ? 'Knowledge Studio' : s === 'Quality' ? 'Quality & review' : s}
          </Link>
        ))}
      </nav>
      {section === 'overview' && <Overview d={d} />}
      {section === 'records' && <Records d={d} />}
      {section === 'studio' && <Studio detail={d} />}
      {section === 'import' && <ImportPanel detail={d} />}
      {section === 'versions' && <Versions d={d} />}
      {section === 'quality' && <Quality d={d} />}
      {section === 'settings' && <Settings d={d} />}
    </div>
  );
}
function Overview({ d }: { d: DatasetDetail }) {
  const v = d.versions[0],
    latest = d.summary.versionNumber ? versionLabel(d.summary.versionNumber) : 'Not published';
  return (
    <div className="page-stack">
      <div className="contributor-grid four">
        {[
          { name: 'Snapshot records', n: d.summary.recordCount, Icon: FileText },
          { name: 'Latest version', n: latest, Icon: GitBranch },
          {
            name: 'Snapshot contributors',
            n: new Set(d.records.map((r) => r.contributorId)).size,
            Icon: UsersRound,
          },
          { name: 'Version status', n: d.summary.status, Icon: ShieldCheck },
        ].map(({ name, n, Icon }) => (
          <Card className="research-metric" key={name}>
            <div className="research-inline">
              <Icon size={18} />
              {name}
            </div>
            <strong>{n}</strong>
          </Card>
        ))}
      </div>
      <div className="research-overview">
        <Card className="research-form-card">
          <h2>Dataset card</h2>
          <dl className="contributor-details">
            <div>
              <dt>Example schema</dt>
              <dd>{d.summary.kind} · input, output, explanation</dd>
            </div>
            <div>
              <dt>Permitted purposes</dt>
              <dd>{d.summary.permittedUses.map((u) => useLabels[u]).join(', ')}</dd>
            </div>
            <div>
              <dt>Visibility</dt>
              <dd>{visibilityLabels[d.summary.visibility]}</dd>
            </div>
            <div>
              <dt>Rights</dt>
              <dd>Synthetic declared provenance only; no real license verified.</dd>
            </div>
            <div>
              <dt>Latest version notes</dt>
              <dd>{v?.summary ?? 'No published version'}</dd>
            </div>
          </dl>
          <p>
            Published versions are fixed snapshots. Only approved and permitted versions may be
            referenced by a research experiment.
          </p>
          <Link className={buttonClass('secondary')} href={datasetPath(d.summary.id) + '/records'}>
            Explore records
          </Link>
        </Card>
        <Card className="research-form-card">
          <Database size={22} />
          <h2>Contribution opportunities</h2>
          <p>
            {d.canContribute
              ? 'Create structured examples or propose corrections. Every contribution is independently reviewed.'
              : d.summary.open
                ? 'Sign in as an eligible contributor in the appropriate workspace.'
                : 'This dataset is not accepting open contributions.'}
          </p>
          {d.canContribute ? (
            <Link className={buttonClass()} href={datasetPath(d.summary.id) + '/studio'}>
              Open Knowledge Studio
            </Link>
          ) : (
            !d.role && (
              <Link className={buttonClass('secondary')} href="/contribute">
                Contributor programme
              </Link>
            )
          )}
          <Link className={buttonClass('secondary')} href={datasetPath(d.summary.id) + '/versions'}>
            View versions
          </Link>
        </Card>
      </div>
    </div>
  );
}
function Records({ d }: { d: DatasetDetail }) {
  const { detail } = useDatasets();
  const [version, setVersion] = useState(d.versions[0]?.id ?? ''),
    [query, setQuery] = useState('');
  const chosen = d.versions.find((v) => v.id === version) ?? d.versions[0],
    view = chosen ? detail(d.summary.id, chosen.id) : null;
  const records =
    view?.records.filter((r) =>
      (r.input + ' ' + r.output).toLowerCase().includes(query.trim().toLowerCase()),
    ) ?? [];
  return (
    <div className="page-stack">
      <div>
        <h2>Record explorer</h2>
        <p className="muted-copy">Inspect fictional records within an exact published version.</p>
      </div>
      {chosen ? (
        <>
          <Card className="contributor-grid two">
            <Field id="records-version" label="Dataset version">
              <Select
                id="records-version"
                value={chosen.id}
                onChange={(e) => setVersion(e.target.value)}
              >
                {d.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {versionLabel(v.number)} · {v.status}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="record-search" label="Search records">
              <Input id="record-search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </Field>
          </Card>
          {chosen.status === 'Withdrawn' ? (
            <Alert tone="warning" title="Version withdrawn">
              {chosen.withdrawalReason} · Contents unavailable for future use. Historical metadata
              remains visible.
            </Alert>
          ) : records.length ? (
            <Card className="research-form-card">
              <p className="muted-copy" aria-live="polite">
                {records.length} matching records
              </p>
              <div className="dataset-table-wrap">
                <table className="dataset-table">
                  <thead>
                    <tr>
                      <th>Input / question</th>
                      <th>Response</th>
                      <th>Contributor</th>
                      <th>Provenance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td>{r.input}</td>
                        <td>
                          {r.output}
                          <details>
                            <summary>Explanation</summary>
                            <p>{r.explanation}</p>
                          </details>
                        </td>
                        <td>{r.contributorName}</td>
                        <td>
                          {r.source}
                          <p className="muted-copy">
                            {r.rights === 'original'
                              ? 'Fictional original'
                              : 'Fictional authorized'}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <EmptyState
              title="No matching records"
              description="Try a different search or dataset version."
            />
          )}
        </>
      ) : (
        <EmptyState
          title="No published version yet"
          description="An owner must publish independently approved contributions before records appear."
        />
      )}
    </div>
  );
}
function Versions({ d }: { d: DatasetDetail }) {
  const { act, feedback } = useDatasetActions(d),
    approved = d.contributions.filter((c) => c.status === 'Approved' && !c.includedIn);
  return (
    <div className="page-stack">
      <div>
        <h2>Dataset versions</h2>
        <p className="muted-copy">
          Every published version preserves its reviewed record snapshot. Withdrawal blocks new
          selection but preserves historical references.
        </p>
      </div>
      {d.versions.length ? (
        d.versions.map((v) => (
          <Card className="research-form-card" key={v.id}>
            <div className="page-heading">
              <div>
                <h3>{versionLabel(v.number)}</h3>
                <p className="muted-copy">
                  {v.recordCount} records · {v.permittedUses.map((u) => useLabels[u]).join(', ')}
                </p>
              </div>
              <Status status={v.status} />
            </div>
            <p>{v.summary}</p>
            <div className="research-inline">
              <Badge tone="success">{v.changes.added} added</Badge>
              <Badge>{v.changes.modified} modified</Badge>
              <Badge>{v.changes.removed} removed</Badge>
            </div>
            {d.usage
              .filter((u) => u.versionId === v.id)
              .map((u) => (
                <div className="research-inline" key={u.projectId + u.experimentId}>
                  <Link
                    className="text-link"
                    href={'/labs/research/' + u.projectId + '/experiments/' + u.experimentId}
                  >
                    {u.projectName} · {useLabels[u.purpose]}
                  </Link>
                  <Badge tone={u.usable ? 'success' : 'warning'}>
                    {u.usable ? 'Referenced' : 'Historical only'}
                  </Badge>
                </div>
              ))}
            {v.previousId && (
              <p className="muted-copy">Previous version: {versionLabel(v.number - 1)}</p>
            )}
            {v.status === 'Published' &&
              d.summary.visibility === 'public' &&
              d.summary.status !== 'Archived' &&
              d.scope && (
                <Link
                  href={
                    '/labs/proposals/new?dataset=' +
                    encodeURIComponent(d.summary.id) +
                    '&version=' +
                    encodeURIComponent(v.id)
                  }
                  className={buttonClass('secondary')}
                >
                  Create proposal from dataset version
                </Link>
              )}

            {v.status === 'Withdrawn' ? (
              <Alert tone="warning" title="Withdrawal reason">
                {v.withdrawalReason}
              </Alert>
            ) : (
              d.canManage && (
                <details>
                  <summary>Withdraw this version</summary>
                  <FormCard
                    title="Withdraw published version"
                    submit="Withdraw version"
                    onSubmit={(data) =>
                      act({
                        type: 'withdraw-version',
                        versionId: v.id,
                        reason: value(data, 'reason'),
                      })
                    }
                  >
                    <Text name="reason" label="Withdrawal reason" long />
                    <label className="contributor-checkbox">
                      <Checkbox required />
                      Block this version from future use.
                    </label>
                  </FormCard>
                </details>
              )
            )}
          </Card>
        ))
      ) : (
        <EmptyState
          title="No published versions"
          description="Publish only after contributions have been independently approved."
        />
      )}
      {d.canManage && d.summary.status !== 'Archived' && (
        <Card className="research-form-card">
          <h2>Prepare next version</h2>
          <p>{approved.length} independently approved unpublished contributions.</p>
          {approved.length > 0 && d.summary.status !== 'Withdrawn' ? (
            <>
              <ul className="dataset-simple-list">
                {approved.map((c) => (
                  <li key={c.id}>
                    {c.operation} · {c.example.input} — {c.authorName}
                  </li>
                ))}
              </ul>
              <FormCard
                title="Publish reviewed snapshot"
                submit="Publish preview version"
                onSubmit={(data) =>
                  act({ type: 'publish', versionId: idFor(), summary: value(data, 'summary') })
                }
              >
                <Text name="summary" label="Version change summary" long max={400} />
                <label className="contributor-checkbox">
                  <Checkbox required />
                  Publish this fictional immutable snapshot for its permitted purposes only.
                </label>
              </FormCard>
            </>
          ) : (
            <p className="muted-copy">
              {d.summary.status === 'Withdrawn'
                ? 'The latest baseline is withdrawn. Remediation requires a separate reviewed workflow.'
                : 'No approved contributions ready to publish.'}
            </p>
          )}
        </Card>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
function Quality({ d }: { d: DatasetDetail }) {
  const { actor, candidates } = useDatasets();
  const { act, feedback } = useDatasetActions(d);
  const possible = candidates(d.summary.id);
  const records = d.contributions.filter(
    (c) =>
      d.canManage ||
      (d.role === 'reviewer' && c.reviewerId === actor.identityId) ||
      c.authorId === actor.identityId,
  );
  return (
    <div className="page-stack">
      <div>
        <h2>Quality & independent review</h2>
        <p className="muted-copy">
          Structural validation detects invalid or duplicate examples; human review assesses
          accuracy, rights, quality and permitted use.
        </p>
      </div>
      <div className="contributor-grid three">
        {[
          [
            'Awaiting independent review',
            records.filter((c) => c.status === 'Independent review').length,
          ],
          ['Changes requested', records.filter((c) => c.status === 'Changes requested').length],
          ['Approved', records.filter((c) => c.status === 'Approved').length],
        ].map(([label, n]) => (
          <Card className="research-metric" key={label}>
            <p>{label}</p>
            <strong>{n}</strong>
          </Card>
        ))}
      </div>
      {d.canManage && (
        <section className="contributor-section">
          <h2>Designated reviewers</h2>
          {d.reviewers.length ? (
            <Card className="research-list">
              {d.reviewers.map((g) => (
                <div className="research-list-row" key={g.identityId}>
                  <div className="research-avatar" aria-hidden="true">
                    {g.name
                      .split(' ')
                      .map((s) => s[0])
                      .join('')}
                  </div>
                  <span>{g.name}</span>
                  <Badge>Reviewer</Badge>
                </div>
              ))}
            </Card>
          ) : (
            <EmptyState
              title="No independent reviewer designated"
              description="Approval remains unavailable until an eligible separate reviewer is designated."
            />
          )}
          {possible.length > 0 && d.summary.status !== 'Archived' ? (
            <FormCard
              title="Designate independent reviewer"
              submit="Grant reviewer role"
              onSubmit={(data) =>
                act({ type: 'grant-reviewer', identityId: value(data, 'reviewer') })
              }
            >
              <Choice
                name="reviewer"
                label="Eligible demo contributor"
                options={possible.map((c) => ({ value: c.id, label: c.name }))}
              />
              <p className="muted-copy">
                A dataset reviewer grant is separate from programme and project review authority.
              </p>
            </FormCard>
          ) : (
            <p className="muted-copy">
              Private cross-tenant reviewer invitations are unavailable in this preview. Eligible
              project grants must exist before a project-restricted reviewer can be assigned.
            </p>
          )}
          <FeedbackNotice feedback={feedback} />
        </section>
      )}
      <section className="contributor-section">
        <h2>
          {d.canManage
            ? 'Contribution review records'
            : d.role === 'reviewer'
              ? 'Assigned contribution reviews'
              : 'My review outcomes'}
        </h2>
        {records.length ? (
          records.map((c) => <ContributionCard detail={d} c={c} key={c.id} reviewOnly />)
        ) : (
          <EmptyState
            title="No review records in this context"
            description="Only assigned reviews or your own submission outcomes are visible."
          />
        )}
      </section>
    </div>
  );
}
function Settings({ d }: { d: DatasetDetail }) {
  const { act, feedback } = useDatasetActions(d);
  if (!d.canManage || !d.draft) return <DatasetDenied />;
  return (
    <div className="page-stack">
      <Card className="research-form-card">
        <h2>Dataset ownership & permissions</h2>
        <dl className="contributor-details">
          <div>
            <dt>Owning workspace</dt>
            <dd>{d.ownerLabel}</dd>
          </div>
          <div>
            <dt>Visibility</dt>
            <dd>{visibilityLabels[d.summary.visibility]}</dd>
          </div>
          <div>
            <dt>Configured purposes</dt>
            <dd>{d.draft.permittedUses.map((u) => useLabels[u]).join(', ')}</dd>
          </div>
        </dl>
        <p>
          Ownership, visibility and purpose declarations are not silently widened. Migration,
          institutional invitations and rights changes need separate governance workflows.
        </p>
      </Card>
      <FormCard
        title="Dataset settings"
        submit="Save dataset settings"
        onSubmit={(data) =>
          act({
            type: 'settings',
            open: data.get('open') === 'yes',
            archived: value(data, 'status') === 'archived',
          })
        }
      >
        {!['private', 'institutional-private'].includes(d.summary.visibility) && (
          <label className="contributor-checkbox">
            <Checkbox name="open" value="yes" defaultChecked={d.draft.open} />
            Accept contributions from eligible users
          </label>
        )}
        <Choice
          name="status"
          label="Dataset status"
          initial={d.summary.status === 'Archived' ? 'archived' : 'active'}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived (read-only)' },
          ]}
        />
        <FeedbackNotice feedback={feedback} />
      </FormCard>
    </div>
  );
}
