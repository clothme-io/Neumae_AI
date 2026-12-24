'use client';
import Link from 'next/link';
import { useId } from 'react';
import { Alert, Badge, Checkbox, buttonClass, EmptyState } from '@neumae/ui';
import type {
  DatasetCommand,
  DatasetContribution,
  DatasetExample,
  DatasetSummary,
  DatasetUse,
} from '@neumae/contracts';
import { datasetUses } from '@neumae/contracts';
import { Text, Choice, value, useFeedback } from '@/components/preview-form';
import type { DatasetDetail } from '../application/ports/dataset-repository';
import { admitted, useLabels, visibilityLabels } from '../domain/dataset';
import { useDatasets } from './context';
export const basePath = '/labs/datasets';
export const datasetPath = (id: string) => basePath + '/' + id;
export const option = (v: string) => ({ value: v, label: v });
export function DatasetNotice() {
  return (
    <Alert title="Dataset development preview">
      Use fictional sample data only. Changes remain in memory and reset on refresh or identity
      change. No server uploads, real data approval, training, publishing or compensation takes
      place.
    </Alert>
  );
}
export function DatasetNav() {
  const { actor, mine, detail } = useDatasets(),
    member = admitted(actor);
  return (
    <nav className="contributor-links" aria-label="Dataset navigation">
      <Link href={basePath}>Explore datasets</Link>
      {member && (
        <>
          <Link href={basePath + '/mine'}>My datasets</Link>
          <Link href={basePath + '/opportunities'}>Contribution opportunities</Link>
          <Link href={basePath + '/contributions'}>My contributions</Link>
          {mine.some((d) => detail(d.id)?.role === 'reviewer') && (
            <Link href={basePath + '/review'}>Review queue</Link>
          )}
          {actor.canCreate && <Link href={basePath + '/new'}>Create dataset</Link>}
        </>
      )}
    </nav>
  );
}
export function DatasetDenied() {
  return (
    <EmptyState
      title="Dataset access required"
      description="This dataset or section is unavailable in the current identity and workspace. Restricted information is not disclosed."
      action={
        <Link className={buttonClass('secondary')} href={basePath}>
          Explore datasets
        </Link>
      }
    />
  );
}
export function Status({
  status,
}: {
  status: DatasetSummary['status'] | DatasetContribution['status'];
}) {
  return (
    <Badge
      tone={
        status === 'Published' || status === 'Approved'
          ? 'success'
          : status === 'Rejected' || status === 'Quarantined' || status === 'Withdrawn'
            ? 'danger'
            : status === 'Changes requested'
              ? 'warning'
              : status === 'Independent review' || status === 'Submitted'
                ? 'info'
                : 'neutral'
      }
    >
      {status}
    </Badge>
  );
}
export function DatasetBadges({ d }: { d: DatasetSummary }) {
  return (
    <div className="contributor-badges">
      <Status status={d.status} />
      <Badge>{visibilityLabels[d.visibility]}</Badge>
      {d.open && <Badge tone="info">Contributions open</Badge>}
    </div>
  );
}
export function Uses({
  allowed = datasetUses,
  initial = [],
}: {
  allowed?: readonly DatasetUse[];
  initial?: readonly DatasetUse[];
}) {
  const id = useId();
  return (
    <fieldset className="research-fieldset">
      <legend>Permitted uses</legend>
      <div className="research-inline">
        {allowed.map((u) => (
          <label className="contributor-checkbox" key={u} htmlFor={id + u}>
            <Checkbox id={id + u} name="uses" value={u} defaultChecked={initial.includes(u)} />
            {useLabels[u]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export const readUses = (d: FormData) => d.getAll('uses').map(String) as DatasetUse[];
export function ExampleFields({
  detail,
  initial,
  operation = 'add',
}: {
  detail: DatasetDetail;
  initial?: DatasetExample;
  operation?: DatasetContribution['operation'];
}) {
  const kind = detail.summary.kind;
  return (
    <>
      <div className="dataset-schema">
        <Badge>{kind}</Badge>
        <span>
          {detail.summary.category} · {detail.summary.language}
        </span>
      </div>
      <Text
        name="input"
        label={
          kind === 'Translation'
            ? 'Original text'
            : kind === 'Classification'
              ? 'Text to classify'
              : 'Question or instruction'
        }
        initial={initial?.input}
        long
        max={1800}
      />
      <Text
        name="output"
        label={
          kind === 'Translation'
            ? 'Translation'
            : kind === 'Classification'
              ? 'Correct label'
              : 'Expected response'
        }
        initial={initial?.output}
        long
        max={1800}
        required={operation !== 'remove'}
      />
      <Text
        name="explanation"
        label={operation === 'remove' ? 'Removal rationale' : 'Supporting explanation'}
        initial={operation === 'remove' ? '' : initial?.explanation}
        long
        max={1800}
      />
      <ProvenanceFields detail={detail} initial={initial} />
    </>
  );
}
export function ProvenanceFields({
  detail,
  initial,
}: {
  detail: DatasetDetail;
  initial?: DatasetExample;
}) {
  return (
    <>
      <Text
        name="source"
        label="Fictional source / provenance"
        initial={initial?.source}
        long
        max={300}
      />
      <Choice
        name="rights"
        label="Rights declaration (preview only)"
        initial={initial?.rights ?? ''}
        options={[
          { value: '', label: 'Choose a declaration' },
          { value: 'original', label: 'Fictional original contribution' },
          { value: 'authorized', label: 'Fictional documented permission' },
        ]}
      />
      <Uses
        allowed={detail.allowedUses}
        initial={initial?.permittedUses ?? detail.allowedUses.slice(0, 1)}
      />
      <p className="muted-copy">
        A declaration is not verified permission. Independent review must assess the source and
        permitted purpose.
      </p>
    </>
  );
}
export function readExample(d: FormData): DatasetExample {
  return {
    input: value(d, 'input'),
    output: value(d, 'output'),
    explanation: value(d, 'explanation'),
    source: value(d, 'source'),
    rights: value(d, 'rights') as DatasetExample['rights'],
    permittedUses: readUses(d),
  };
}
type Scoped = Extract<DatasetCommand, { scope: { datasetId: string } }>;
type Action = Scoped extends infer C ? (C extends Scoped ? Omit<C, 'scope'> : never) : never;
export function useDatasetActions(detail: DatasetDetail) {
  const { dispatch } = useDatasets();
  const { feedback, report } = useFeedback();
  return {
    feedback,
    act: (c: Action) =>
      detail.scope
        ? report(dispatch({ ...c, scope: detail.scope } as DatasetCommand))
        : report({ ok: false, error: 'Dataset scope unavailable.' }),
  };
}
