'use client';
import Link from 'next/link';
import { useState, useRef } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Field,
  Input,
  Select,
  buttonClass,
} from '@neumae/ui';
import type { DatasetContribution, DatasetExample } from '@neumae/contracts';
import { Choice, Text, FormCard, FeedbackNotice, idFor, value } from '@/components/preview-form';
import type { DatasetDetail } from '../application/ports/dataset-repository';
import { useDatasets } from './context';
import {
  DatasetDenied,
  datasetPath,
  ExampleFields,
  ProvenanceFields,
  readExample,
  readUses,
  Status,
  useDatasetActions,
} from './shared';
import { maxImportBytes, parseImport, sampleCsv, importedExample } from '../domain/import';
import { useLabels } from '../domain/dataset';

export function ContributionCard({
  detail,
  c,
  reviewOnly = false,
}: {
  detail: DatasetDetail;
  c: DatasetContribution;
  reviewOnly?: boolean;
}) {
  const { actor } = useDatasets();
  const { act, feedback } = useDatasetActions(detail);
  const own = c.authorId === actor.identityId,
    editable =
      own &&
      detail.canContribute &&
      !c.includedIn &&
      ['Draft', 'Changes requested'].includes(c.status);
  const active = detail.summary.status !== 'Archived';
  const independent =
    active &&
    detail.role === 'reviewer' &&
    c.reviewerId === actor.identityId &&
    !own &&
    c.status === 'Independent review';
  const eligibleReviewers = detail.reviewers.filter((g) => g.identityId !== c.authorId);
  const [editing, setEditing] = useState(false);
  return (
    <Card className="research-form-card" id={'contribution-' + c.id}>
      <div className="research-inline">
        <Status status={c.status} />
        <Badge>{c.operation}</Badge>
        {c.includedIn && <Badge tone="success">Included in version</Badge>}
      </div>
      <h3 className="research-body">{c.example.input}</h3>
      <p className="muted-copy">Contributor: {c.authorName}</p>
      <dl className="contributor-details">
        <div>
          <dt>Expected response</dt>
          <dd className="research-body">{c.example.output || 'Removal proposal'}</dd>
        </div>
        <div>
          <dt>Explanation</dt>
          <dd className="research-body">{c.example.explanation}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd className="research-body">{c.example.source}</dd>
        </div>
        <div>
          <dt>Rights</dt>
          <dd>
            {c.example.rights === 'original' ? 'Fictional original' : 'Fictional authorized'} ·{' '}
            {c.example.permittedUses.map((u) => useLabels[u]).join(', ')}
          </dd>
        </div>
        <div>
          <dt>Independent reviewer</dt>
          <dd>
            {c.reviewerId
              ? (detail.reviewers.find((r) => r.identityId === c.reviewerId)?.name ??
                (c.reviewerId === actor.identityId ? actor.name : 'Assigned reviewer'))
              : 'Not assigned'}
          </dd>
        </div>
      </dl>
      <details>
        <summary>Contribution history ({c.history.length})</summary>
        <ol className="contributor-timeline">
          {[...c.history].reverse().map((h, i) => (
            <li key={i}>
              <strong>
                {h.status} · {h.actorName}
              </strong>
              <p>{h.note}</p>
            </li>
          ))}
        </ol>
      </details>
      {!reviewOnly && editable && (
        <Button variant="secondary" onClick={() => setEditing(!editing)}>
          {editing ? 'Cancel editing' : 'Edit draft'}
        </Button>
      )}
      {editing && editable && (
        <FormCard
          title="Revise example"
          submit="Save revised draft"
          onSubmit={(d) => {
            const ok = act({ type: 'edit', id: c.id, example: readExample(d) });
            if (ok) setEditing(false);
            return ok;
          }}
        >
          <ExampleFields detail={detail} initial={c.example} operation={c.operation} />
        </FormCard>
      )}
      {active && (
        <div className="research-inline">
          {own && detail.canContribute && c.status === 'Draft' && (
            <Button onClick={() => act({ type: 'submit', id: c.id })}>Submit for review</Button>
          )}
          {((own && detail.canContribute) || detail.canManage) && c.status === 'Submitted' && (
            <Button onClick={() => act({ type: 'validate', id: c.id })}>
              Run structural validation
            </Button>
          )}
          {own &&
            !c.includedIn &&
            ['Draft', 'Submitted', 'Independent review', 'Changes requested', 'Approved'].includes(
              c.status,
            ) && (
              <Button variant="secondary" onClick={() => act({ type: 'withdraw', id: c.id })}>
                Withdraw contribution
              </Button>
            )}
        </div>
      )}
      {detail.canManage &&
        active &&
        c.status === 'Independent review' &&
        eligibleReviewers.length > 0 && (
          <FormCard
            title="Assign reviewer"
            submit="Assign reviewer"
            onSubmit={(d) => act({ type: 'assign', id: c.id, reviewerId: value(d, 'reviewer') })}
          >
            <Choice
              name="reviewer"
              label="Independent dataset reviewer"
              initial={c.reviewerId}
              options={eligibleReviewers.map((g) => ({ value: g.identityId, label: g.name }))}
            />
          </FormCard>
        )}
      {independent && (
        <FormCard
          title="Independent quality review"
          submit="Record decision"
          onSubmit={(d) =>
            act({
              type: 'review',
              id: c.id,
              decision: value(d, 'decision') as
                'Approved' | 'Changes requested' | 'Rejected' | 'Quarantined',
              note: value(d, 'note'),
            })
          }
        >
          <Alert title="Review checklist">
            Review accuracy, duplication, safety, provenance, rights and permitted use. This is a
            fictional decision, not real authorization.
          </Alert>
          <Choice
            name="decision"
            label="Review outcome"
            initial="Changes requested"
            options={['Changes requested', 'Approved', 'Rejected', 'Quarantined'].map((v) => ({
              value: v,
              label: v,
            }))}
          />
          <Text name="note" label="Decision rationale" long />
          <label className="contributor-checkbox">
            <Checkbox required />I have reviewed the fictional evidence independently.
          </label>
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </Card>
  );
}
export function Studio({ detail }: { detail: DatasetDetail }) {
  const { actor } = useDatasets();
  const { act, feedback } = useDatasetActions(detail);
  const [target, setTarget] = useState(''),
    [operation, setOperation] = useState<'replace' | 'remove'>('replace');
  const targetRecord = detail.records.find((r) => r.id === target) ?? detail.records[0];
  if (!detail.role) return <DatasetDenied />;
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h2>Knowledge Studio</h2>
          <p className="muted-copy">
            Turn expertise into structured examples, corrections or evaluation records. No code
            needed.
          </p>
        </div>
        {detail.canContribute && (
          <Link
            className={buttonClass('secondary')}
            href={datasetPath(detail.summary.id) + '/import'}
          >
            Import fictional samples
          </Link>
        )}
      </div>
      {detail.canContribute && (
        <>
          <FormCard
            title="Create knowledge example"
            submit="Save draft example"
            reset
            onSubmit={(d) =>
              act({
                type: 'draft',
                id: idFor(),
                operation: 'add',
                targetId: '',
                example: readExample(d),
              })
            }
          >
            <ExampleFields detail={detail} />
            <FeedbackNotice feedback={feedback} />
          </FormCard>
          {targetRecord && (
            <FormCard
              title="Propose a correction or removal"
              submit="Save revision proposal"
              onSubmit={(d) =>
                act({
                  type: 'draft',
                  id: idFor(),
                  operation,
                  targetId: targetRecord.id,
                  example: readExample(d),
                })
              }
            >
              <Field id="studio-target" label="Published record">
                <Select
                  id="studio-target"
                  value={targetRecord.id}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  {detail.records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.input}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="studio-operation" label="Proposed change">
                <Select
                  id="studio-operation"
                  value={operation}
                  onChange={(e) => setOperation(e.target.value as typeof operation)}
                >
                  <option value="replace">Correct or replace</option>
                  <option value="remove">Request removal</option>
                </Select>
              </Field>
              <ExampleFields
                key={targetRecord.id + operation}
                detail={detail}
                initial={targetRecord}
                operation={operation}
              />
            </FormCard>
          )}
        </>
      )}
      <section className="contributor-section">
        <h2>My contributions in this dataset</h2>
        {detail.contributions.some((c) => c.authorId === actor.identityId) ? (
          detail.contributions
            .filter((c) => c.authorId === actor.identityId)
            .map((c) => <ContributionCard key={c.id} detail={detail} c={c} />)
        ) : (
          <EmptyState
            title="No personal contribution records"
            description="Create a draft or import a fictional sample when contributions are enabled."
          />
        )}
      </section>
      {!detail.canContribute && (
        <p className="muted-copy">
          Your current project or dataset role does not permit creating examples.
        </p>
      )}
    </div>
  );
}
export function ImportPanel({ detail }: { detail: DatasetDetail }) {
  const { act, feedback } = useDatasetActions(detail);
  const [parsed, setParsed] = useState<ReturnType<typeof parseImport> | null>(null),
    [name, setName] = useState(''),
    [confirmed, setConfirmed] = useState(false),
    [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  if (!detail.canContribute) return <DatasetDenied />;
  async function fileSelected(file: File | undefined) {
    const seq = ++sequence.current;
    setParsed(null);
    setName(file?.name ?? '');
    if (!file) return;
    if (!confirmed || file.size > maxImportBytes) {
      setParsed({
        ok: false,
        error: 'Confirm fictional data only, with a file no larger than 64 KiB.',
      });
      return;
    }
    setLoading(true);
    try {
      const text = await file.text();
      if (seq === sequence.current)
        setParsed(parseImport(text, file.name.split('.').at(-1)?.toLowerCase() ?? ''));
    } catch {
      if (seq === sequence.current)
        setParsed({ ok: false, error: 'Unable to read this fictional sample. Try again.' });
    } finally {
      if (seq === sequence.current) setLoading(false);
    }
  }
  function sample() {
    sequence.current++;
    setLoading(false);
    setName('fictional-example.csv');
    setParsed(parseImport(sampleCsv, 'csv'));
  }
  function submit(d: FormData) {
    if (!parsed?.ok || !confirmed) return false;
    const ok = act({
      type: 'import',
      examples: parsed.rows.map((row) => ({
        id: idFor(),
        example: importedExample(
          row,
          value(d, 'source'),
          value(d, 'rights') as DatasetExample['rights'],
          readUses(d),
        ),
      })),
    });
    if (ok) {
      setParsed(null);
      setName('');
    }
    return ok;
  }
  return (
    <div className="page-stack">
      <div>
        <h2>Import fictional dataset sample</h2>
        <p className="muted-copy">
          CSV, JSON and JSONL · maximum 25 rows / 64 KiB · input, output, explanation fields only.
        </p>
      </div>
      <Card className="research-form-card">
        <h3>Select sample data</h3>
        <label className="contributor-checkbox">
          <Checkbox
            checked={confirmed}
            onChange={(e) => {
              setConfirmed(e.target.checked);
              if (!e.target.checked) {
                sequence.current++;
                setParsed(null);
                setName('');
                setLoading(false);
              }
            }}
          />
          I confirm this file contains only fictional examples and no private information.
        </label>
        <Field id="sample-file" label="Fictional sample file">
          <Input
            key={confirmed ? 'enabled' : 'disabled'}
            id="sample-file"
            type="file"
            accept=".csv,.json,.jsonl"
            disabled={!confirmed || loading}
            onChange={(e) => void fileSelected(e.target.files?.[0])}
          />
        </Field>
        <Button variant="secondary" disabled={!confirmed} onClick={sample}>
          Use built-in CSV example
        </Button>
        {loading && (
          <Alert title="Reading local sample" announce>
            Nothing is sent to a server.
          </Alert>
        )}
        {parsed && !parsed.ok && <Alert tone="danger" title={parsed.error} announce />}
        {parsed?.ok && (
          <Alert tone="success" title={parsed.rows.length + ' valid structured rows'} announce>
            {name} · structure only, not quality or rights approval.
          </Alert>
        )}
      </Card>
      {parsed?.ok && (
        <>
          <Card className="research-form-card">
            <h3>Record preview</h3>
            <div className="dataset-table-wrap">
              <table className="dataset-table">
                <thead>
                  <tr>
                    <th>Input</th>
                    <th>Output</th>
                    <th>Explanation</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.input}</td>
                      <td>{r.output}</td>
                      <td>{r.explanation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <FormCard
            title="Provenance & permitted use"
            submit="Create draft examples"
            onSubmit={submit}
          >
            <ProvenanceFields detail={detail} />
          </FormCard>
        </>
      )}
      <FeedbackNotice feedback={feedback} />
      <Link className={buttonClass('secondary')} href={datasetPath(detail.summary.id) + '/studio'}>
        Return to Knowledge Studio
      </Link>
    </div>
  );
}
