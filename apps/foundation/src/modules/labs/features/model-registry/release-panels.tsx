import Link from 'next/link';
import { Alert, Badge, Card, DataTable, EmptyState, buttonClass } from '@neumae/ui';
import type { ModelReleaseDto, RegistryModelDto } from '@neumae/contracts';
import { FileCheck2, Scale, ShieldCheck, ArrowUpRight, Clock3, Activity } from 'lucide-react';
export function modelHref(id: string, version: string, tab: string) {
  return (
    '/labs/models/' +
    encodeURIComponent(id) +
    '?' +
    new URLSearchParams({ version, tab }).toString()
  );
}
export function playgroundHref(modelId: string, version: string) {
  return '/labs/playground?' + new URLSearchParams({ model: modelId, version }).toString();
}
export function ReleaseOverview({
  model,
  release,
}: {
  model: RegistryModelDto;
  release: ModelReleaseDto;
}) {
  return (
    <div className="release-panel-stack">
      <Card className="release-card labs-readiness">
        <div className="release-section-title">
          <FileCheck2 size={21} />
          <h2>Release readiness</h2>
          <Badge tone="warning">0 of {release.gates.length} completed</Badge>
        </div>
        <p>Public release requires verified evidence, independent review and authorization.</p>
        <div
          className="labs-gate-rail"
          role="img"
          aria-label={`0 of ${release.gates.length} release requirements completed`}
        >
          {release.gates.map((gate) => (
            <span key={gate.id} />
          ))}
        </div>
        <div className="release-gates">
          {release.gates.map((gate) => (
            <div className="release-gate" key={gate.id}>
              <Clock3 size={19} aria-hidden="true" />
              <div>
                <strong>{gate.label}</strong>
                <p>{gate.detail}</p>
              </div>
              <Badge tone={gate.status === 'pending' ? 'warning' : 'neutral'}>
                {gate.status === 'pending' ? 'Pending' : 'Not started'}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
      <div className="release-overview-grid">
        <Card className="release-card">
          <h2>Release summary</h2>
          <p>{release.summary}</p>
          <h3>Changes in this version</h3>
          <ul className="release-bullets">
            {release.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </Card>
        <Card className="release-card">
          <h2>Version information</h2>
          <dl className="release-facts">
            {[
              ['Version', release.version],
              ['Capability', model.capability],
              ['Stage', release.stage],
              ['Parameters', release.architecture.parameters],
              ['Documentation date', release.date],
              ['Artifact access', 'Unavailable'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
export function ModelCardPanel({ release }: { release: ModelReleaseDto }) {
  const a = release.architecture;
  return (
    <div className="release-panel-stack">
      <Card className="release-card">
        <h2>Architecture & training</h2>
        <dl className="detail-grid">
          {[
            ['Architecture family', a.family],
            ['Parameter count', a.parameters],
            ['Context length', a.contextLength],
            ['Planned modalities', a.modalities],
            ['Training data', a.trainingData],
            ['Provenance', 'Not verified'],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <Alert title="Architecture not verified">
          These fields are documentation placeholders. No architecture selection, training data,
          parameters or context limit is claimed.
        </Alert>
      </Card>
      <div className="release-overview-grid">
        <Card className="release-card">
          <h2>Intended research uses</h2>
          <ul className="release-bullets">
            {release.intendedUses.map((use) => (
              <li key={use}>{use}</li>
            ))}
          </ul>
        </Card>
        <Card className="release-card">
          <h2>Limitations</h2>
          <ul className="release-bullets">
            {release.limitations.map((use) => (
              <li key={use}>{use}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
export function EvaluationsPanel({ release }: { release: ModelReleaseDto }) {
  const samples = release.evaluations.filter((e) => e.illustrativeScore !== undefined);
  return (
    <div className="release-panel-stack">
      <Alert tone="warning" title="No measured benchmark results">
        No model evaluation has been run. Illustrative scores below are invented solely to
        demonstrate the interface; they are not performance claims or comparisons.
      </Alert>
      {release.evaluations.length === 0 ? (
        <EmptyState
          icon={<Activity size={22} />}
          title="No evaluation records"
          description="This earlier documentation snapshot has no evaluation evidence."
        />
      ) : (
        <>
          <Card className="release-card">
            <h2>Evaluation evidence</h2>
            <DataTable
              caption="Evaluation evidence"
              rows={release.evaluations}
              getRowKey={(e) => e.id}
              columns={[
                {
                  id: 'task',
                  header: 'Evaluation',
                  cell: (e) => (
                    <div className="table-person">
                      <strong>{e.name}</strong>
                      <small>{e.area}</small>
                    </div>
                  ),
                },
                { id: 'method', header: 'Proposed method', cell: (e) => e.methodology },
                { id: 'result', header: 'Measured result', cell: () => '—' },
                {
                  id: 'status',
                  header: 'Status',
                  cell: (e) => <Badge tone="warning">{e.status}</Badge>,
                },
              ]}
            />
          </Card>
          {samples.length > 0 && (
            <Card className="release-card">
              <h2>Illustrative benchmark layout</h2>
              <p>Mock scores on a 0–100 scale, only for reviewing the chart presentation.</p>
              <div className="benchmark-examples">
                {samples.map((e) => (
                  <div className="benchmark-row" key={e.id}>
                    <div>
                      <strong>{e.name}</strong>
                      <span>{e.illustrativeScore}/100 · synthetic</span>
                    </div>
                    <progress
                      max={100}
                      value={e.illustrativeScore}
                      aria-label={e.name + ' illustrative score'}
                      className="benchmark-progress"
                    />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
export function VersionsPanel({
  model,
  release,
  history,
}: {
  model: RegistryModelDto;
  release: ModelReleaseDto;
  history: readonly ModelReleaseDto[];
}) {
  return (
    <Card className="release-card">
      <h2>Version history</h2>
      <p>Fictional documentation snapshots. No downloadable artifacts are attached.</p>
      <div className="release-history">
        {history.map((item) => (
          <article className="release-version" key={item.version}>
            <div className="release-section-title">
              <strong className="release-version-id">v{item.version}</strong>
              <Badge tone={item.stage === 'Candidate' ? 'warning' : 'neutral'}>{item.stage}</Badge>
              {item.version === model.version && <Badge>Latest example</Badge>}
              {item.version === release.version && <Badge tone="info">Selected</Badge>}
            </div>
            <span className="muted-copy">{item.date}</span>
            <p>{item.summary}</p>
            <ul className="release-bullets">
              {item.changes.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ul>
            {item.version !== release.version && (
              <Link
                className={buttonClass('secondary', 'sm')}
                href={modelHref(model.id, item.version, 'overview')}
              >
                View v{item.version}
                <ArrowUpRight size={14} />
              </Link>
            )}
          </article>
        ))}
      </div>
    </Card>
  );
}
export function LicensingPanel({ release }: { release: ModelReleaseDto }) {
  return (
    <div className="release-panel-stack">
      <Card className="release-card">
        <div className="release-section-title">
          <Scale size={21} />
          <h2>License & access</h2>
          <Badge tone="warning">{release.license.status}</Badge>
        </div>
        <p>
          Model-specific license and commercial terms must be approved before distribution. This
          record does not grant access to weights, rights to train, deploy or redistribute, or any
          other license.
        </p>
        <dl className="release-facts">
          <div>
            <dt>License</dt>
            <dd>Not assigned</dd>
          </div>
          <div>
            <dt>Weights</dt>
            <dd>Unavailable</dd>
          </div>
          <div>
            <dt>Commercial use</dt>
            <dd>{release.license.commercialUse}</dd>
          </div>
          <div>
            <dt>Artifact downloads</dt>
            <dd>Unavailable</dd>
          </div>
        </dl>
      </Card>
      <Alert icon={<ShieldCheck size={19} />} title="Ownership and governance">
        Official model licensing, customer ownership and release authorization will be published
        after the relevant policy and legal reviews. No actual artifacts or downloads exist in this
        preview.
      </Alert>
    </div>
  );
}
