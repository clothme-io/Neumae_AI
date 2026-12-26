'use client';
import Link from 'next/link';
import { Alert, Badge, Card, EmptyState } from '@neumae/ui';
import type { ResearchScope } from '@neumae/contracts';
import { Choice, FormCard, FeedbackNotice, useFeedback, value } from '@/components/preview-form';
import { useDatasets } from './context';
import { versionLabel, useLabels } from '../domain/dataset';
import { datasetPath } from './shared';
export function ExperimentDatasetLink({
  scope,
  experimentId,
}: {
  scope: ResearchScope;
  experimentId: string;
}) {
  const { links, options, dispatch } = useDatasets();
  const history = links(scope.projectId, experimentId),
    current = history.at(-1),
    eligible = options(scope.projectId, experimentId);
  const { report, feedback } = useFeedback();
  return (
    <Card className="research-form-card">
      <h3>Versioned dataset reference</h3>
      <p className="muted-copy">
        Pin a published version and declared purpose to a draft. The existing experiment metadata
        field remains a separate description; no model execution occurs.
      </p>
      {current ? (
        <div className="research-form-card">
          <div className="research-inline">
            <Badge tone={current.usable ? 'success' : 'danger'}>
              {current.usable ? 'Eligible reference' : 'Use blocked'}
            </Badge>
            <Badge>{useLabels[current.reference.purpose]}</Badge>
          </div>
          <strong>
            {current.reference.datasetName} · {versionLabel(current.reference.versionNumber)}
          </strong>
          {current.usable ? (
            <Link
              className="text-link"
              href={datasetPath(current.reference.datasetId) + '/versions'}
            >
              Inspect version metadata
            </Link>
          ) : (
            <Alert tone="warning" title="Historical reference only">
              This version is unavailable, withdrawn, archived or no longer permitted in this
              context. Do not use it for future research.
            </Alert>
          )}
        </div>
      ) : (
        <EmptyState
          title="No version pinned"
          description="Select an approved published version when creating a draft experiment."
        />
      )}
      {history.length > 1 && (
        <details>
          <summary>Reference history ({history.length})</summary>
          <ul className="dataset-simple-list">
            {[...history].reverse().map(({ reference, usable }, i) => (
              <li key={i}>
                {reference.datasetName} · {versionLabel(reference.versionNumber)} ·{' '}
                {reference.purpose} · {usable ? 'Eligible' : 'Blocked'}
              </li>
            ))}
          </ul>
        </details>
      )}
      {eligible.length > 0 && (
        <FormCard
          title={current ? 'Change draft reference' : 'Pin dataset version'}
          submit="Pin dataset version"
          onSubmit={(data) => {
            const choice = eligible[Number(value(data, 'version'))];
            return (
              !!choice &&
              report(
                dispatch({
                  type: 'link',
                  scope,
                  experimentId,
                  datasetId: choice.datasetId,
                  versionId: choice.versionId,
                  purpose: choice.purpose,
                }),
              )
            );
          }}
        >
          <Choice
            name="version"
            label="Eligible dataset version and purpose"
            options={eligible.map((o, i) => ({ value: String(i), label: o.label }))}
          />
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </Card>
  );
}
