'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExperimentDatasetLink, useDatasets } from '@/modules/datasets/client';
import { Badge, Card, EmptyState, Alert, Checkbox, buttonClass } from '@neumae/ui';
import type { Experiment, ExperimentDraft, ExperimentResults } from '@neumae/contracts';
import type { ResearchDetail } from '../../application/ports/research-repository';
import { canWrite, nextStages, roleNames } from '../../domain/research';
import { useResearch } from './context';
import { ExperimentWorkspace } from './experiment-workspace';
import { proposalPath } from '../../domain/proposals';
import { workspaceEligibility } from '../../domain/experiment-workspace';
import { nameOf, useProjectActions, writable } from './collaboration';
import { Choice, FeedbackNotice, FormCard, idFor, projectPath, Text, value } from './shared';

function DraftFields({ detail, e }: { detail: ResearchDetail; e?: Experiment }) {
  return (
    <>
      <Text name="title" label="Experiment title" initial={e?.title} max={100} />
      <Text name="hypothesis" label="Experiment hypothesis" initial={e?.hypothesis} long />
      <Text
        name="methodology"
        label="Methodology / configuration"
        initial={e?.methodology}
        long
        required={false}
      />
      <Text
        name="dataset"
        label="Dataset reference & version (metadata only)"
        initial={e?.dataset}
        required={false}
      />
      <Text name="metric" label="Metric and unit" initial={e?.metric} required={false} />
      <Text
        name="criterion"
        label="Success criteria"
        initial={e?.criterion}
        long
        required={false}
      />
      <fieldset className="research-fieldset">
        <legend>Experiment contributors</legend>
        <input name="contributors" type="hidden" value={e?.author ?? detail.scope.identityId} />
        <p className="muted-copy">
          Author: {nameOf(detail.project, e?.author ?? detail.scope.identityId)}
        </p>
        <div className="research-inline">
          {detail.project.members
            .filter(
              (m) => canWrite(m.role) && m.identityId !== (e?.author ?? detail.scope.identityId),
            )
            .map((m) => (
              <label className="contributor-checkbox" key={m.identityId}>
                <Checkbox
                  name="contributors"
                  value={m.identityId}
                  defaultChecked={e?.contributors.includes(m.identityId)}
                />
                {m.name}
              </label>
            ))}
        </div>
      </fieldset>
      <Choice
        name="reviewer"
        label="Assigned independent reviewer"
        initial={e?.reviewer ?? ''}
        required={false}
        options={[
          { value: '', label: 'Not assigned' },
          ...detail.project.members
            .filter(
              (m) =>
                m.role === 'reviewer' && m.identityId !== (e?.author ?? detail.scope.identityId),
            )
            .map((m) => ({ value: m.identityId, label: m.name })),
        ]}
      />
    </>
  );
}
function readDraft(d: FormData): ExperimentDraft {
  return {
    title: value(d, 'title'),
    hypothesis: value(d, 'hypothesis'),
    methodology: value(d, 'methodology'),
    dataset: value(d, 'dataset'),
    metric: value(d, 'metric'),
    criterion: value(d, 'criterion'),
    reviewer: value(d, 'reviewer'),
    contributors: d.getAll('contributors').map(String),
  };
}
export function ExperimentsPanel({ detail }: { detail: ResearchDetail }) {
  const { project: p } = detail;
  const { act, feedback } = useProjectActions(detail);
  const router = useRouter();
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h2>Experiments</h2>
          <p className="muted-copy">
            Record hypotheses, methodology, fictional results and independent review. Authorized
            experiments include a browser walkthrough; no jobs are executed.
          </p>
        </div>
        <Badge>{p.experiments.length} records</Badge>
      </div>
      {p.experiments.length ? (
        <div className="contributor-grid two">
          {p.experiments.map((e) => (
            <Card key={e.id} className="research-form-card">
              <Badge tone={e.stage === 'Validated' ? 'success' : 'info'}>{e.stage}</Badge>
              <h3>{e.title}</h3>
              <p>{e.hypothesis}</p>
              <p className="muted-copy">
                {e.baseline.label} · v{e.baseline.version} · {nameOf(p, e.author)}
              </p>
              <Link
                className={buttonClass('secondary')}
                href={projectPath(p.id) + '/experiments/' + e.id}
              >
                {e.stage === 'Exploration authorized'
                  ? 'Open research workspace'
                  : 'Open experiment'}
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No experiments"
          description="Create a synthetic research record to define a reproducible experiment."
        />
      )}
      {writable(detail) && (
        <FormCard
          title="Create experiment"
          submit="Create experiment record"
          onSubmit={(d) => {
            const id = idFor();
            const ok = act({ type: 'experiment', id, draft: readDraft(d) });
            if (ok) router.push(projectPath(p.id) + '/experiments/' + id);
            return ok;
          }}
        >
          <p className="muted-copy">
            Pinned baseline: {p.baseline.label} · v{p.baseline.version}
          </p>
          <DraftFields detail={detail} />
        </FormCard>
      )}
      <FeedbackNotice feedback={feedback} />
    </div>
  );
}
export function ExperimentPanel({ detail, id }: { detail: ResearchDetail; id: string }) {
  const { project: p, role } = detail;
  const e = p.experiments.find((e) => e.id === id);
  const { actor } = useResearch();
  const { links } = useDatasets();
  const pinned = links(p.id, id).at(-1);
  const { act, feedback } = useProjectActions(detail);
  if (!e)
    return (
      <EmptyState
        title="Experiment unavailable"
        description="This experiment does not exist in the selected project."
        action={
          <Link className={buttonClass('secondary')} href={projectPath(p.id) + '/experiments'}>
            Back to experiments
          </Link>
        }
      />
    );
  const author = writable(detail) && e.author === detail.scope.identityId;
  const next =
    p.status === 'active'
      ? nextStages(e, actor, role).filter(
          (stage) =>
            !pinned ||
            pinned.usable ||
            ['Needs revision', 'Negative results', 'Draft'].includes(stage),
        )
      : [];
  return (
    <div className="page-stack">
      <nav className="experiment-breadcrumb" aria-label="Experiment navigation">
        <Link href={projectPath(p.id)} className="text-link">
          {p.name}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={projectPath(p.id) + '/experiments'} className="text-link">
          Back to experiments
        </Link>
      </nav>
      <div className="page-heading">
        <div>
          <div className="research-inline">
            <Badge>{roleNames[role]}</Badge>
            <Badge tone={e.stage === 'Validated' ? 'success' : 'info'}>{e.stage}</Badge>
          </div>
          <h1>{e.title}</h1>
          <p className="lead">{e.hypothesis}</p>
        </div>
      </div>
      <Alert title="Synthetic experiment record">
        Use fictional data only. Session changes reset on refresh or identity change. No GPU jobs,
        model weights, official validation or shared backend are connected.
      </Alert>
      <ExperimentWorkspace
        key={JSON.stringify([
          detail.scope,
          e.id,
          e.stage,
          pinned?.reference.versionId,
          pinned?.usable,
        ])}
        experiment={e}
        denied={workspaceEligibility(p, e, role, detail.scope, actor, !pinned || pinned.usable)}
        dataset={
          pinned
            ? pinned.reference.datasetName + ' · version ' + pinned.reference.versionNumber
            : e.dataset
        }
      />
      <Card className="research-form-card">
        <h3>Methodology</h3>
        <dl className="contributor-details">
          {[
            ['Baseline', e.baseline.label + ' · v' + e.baseline.version],
            ['Author', nameOf(p, e.author)],
            ['Contributors', e.contributors.map((id) => nameOf(p, id)).join(', ')],
            ['Reviewer', e.reviewer ? nameOf(p, e.reviewer) : 'Not assigned'],
            ['Configuration', e.methodology || 'Not defined'],
            ['Dataset reference', e.dataset || 'Not defined'],
            ['Metric', e.metric || 'Not defined'],
            ['Success criteria', e.criterion || 'Not defined'],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="research-body">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <ExperimentDatasetLink scope={detail.scope} experimentId={e.id} />
      {author && e.stage === 'Draft' && (
        <FormCard
          title="Edit methodology"
          submit="Save methodology"
          onSubmit={(d) => act({ type: 'methodology', id: e.id, draft: readDraft(d) })}
        >
          <DraftFields detail={detail} e={e} />
        </FormCard>
      )}
      {e.results && (
        <Card className="research-form-card">
          <div className="page-heading">
            <h3>Recorded evidence</h3>
            {writable(detail) && e.contributors.includes(detail.scope.identityId) && (
              <Link
                className={buttonClass('secondary')}
                href={
                  proposalPath +
                  '/new?project=' +
                  encodeURIComponent(p.id) +
                  '&experiment=' +
                  encodeURIComponent(e.id)
                }
              >
                Create proposal from experiment
              </Link>
            )}
          </div>
          <p className="muted-copy">
            Fictional comparison · {e.metric} · baseline v{e.baseline.version}
          </p>
          <div className="contributor-grid three">
            {[
              ['Baseline', e.baselineValue],
              ['Candidate', e.candidateValue],
              ['Difference', String(Number(e.candidateValue) - Number(e.baselineValue))],
            ].map(([l, v]) => (
              <div key={l} className="research-number">
                <p>{l}</p>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <dl className="contributor-details">
            {[
              ['Results', e.results],
              ['Limitations', e.limitations],
              ['Reproducibility', e.reproduction],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="research-body">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      {author && e.stage === 'Exploration authorized' && (!pinned || pinned.usable) && (
        <FormCard
          title="Record synthetic results"
          submit="Record results"
          onSubmit={(d) => {
            const results: ExperimentResults = {
              baselineValue: value(d, 'baselineValue'),
              candidateValue: value(d, 'candidateValue'),
              results: value(d, 'results'),
              limitations: value(d, 'limitations'),
              reproduction: value(d, 'reproduction'),
            };
            return act({ type: 'results', id: e.id, results });
          }}
        >
          <div className="contributor-grid two">
            <Text name="baselineValue" label="Baseline metric value" max={40} />
            <Text name="candidateValue" label="Candidate metric value" max={40} />
          </div>
          <Text name="results" label="Result interpretation" long />
          <Text name="limitations" label="Limitations" long />
          <Text name="reproduction" label="Reproducibility notes" long />
        </FormCard>
      )}
      {next.length > 0 ? (
        <FormCard
          key={e.stage}
          title="Research review"
          submit="Record preview transition"
          onSubmit={(d) =>
            act({
              type: 'advance',
              id: e.id,
              next: value(d, 'next') as Experiment['stage'],
              note: value(d, 'note'),
            })
          }
        >
          <Choice
            name="next"
            label="Next stage"
            options={next.map((n) => ({ value: n, label: n }))}
          />
          <Text name="note" label="Transition rationale" long />
        </FormCard>
      ) : (
        <p className="muted-copy">
          {e.stage === 'Draft'
            ? 'Complete methodology, dataset reference, metric and success criteria to proceed.'
            : 'No transition available for your current role and experiment stage.'}
        </p>
      )}
      <FeedbackNotice feedback={feedback} />
      <Card className="research-form-card">
        <h3>Experiment history</h3>
        <ol className="contributor-timeline">
          {[...e.history].reverse().map((h, i) => (
            <li key={i}>
              <strong>{h.stage}</strong>
              <p>
                {nameOf(p, h.actor)} · {h.note}
              </p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
