'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import {
  BookOpen,
  Braces,
  CircleCheck,
  Cpu,
  FlaskConical,
  Play,
  Square,
  Terminal,
} from 'lucide-react';
import { Alert, Badge, Button, Field, Progress, Select, Textarea } from '@neumae/ui';
import type { Experiment } from '@neumae/contracts';
import {
  activeRun,
  initialRunState,
  runLog,
  runProgress,
  runReducer,
  walkthroughSteps,
  type RunStatus,
  type WalkthroughMode,
} from '../../domain/experiment-workspace';

const states: Record<RunStatus, string> = {
  queued: 'Queued',
  preparing: 'Preparing',
  running: 'Running',
  completed: 'Completed',
  failed: 'Interrupted',
  cancelled: 'Cancelled',
};
const views = [
  { id: 'notebook', label: 'Notebook', icon: BookOpen },
  { id: 'parameters', label: 'Parameters', icon: Braces },
  { id: 'evaluation', label: 'Evaluation', icon: FlaskConical },
] as const;
type View = (typeof views)[number]['id'];

export function ExperimentWorkspace({
  experiment: e,
  denied,
  dataset,
}: {
  experiment: Experiment;
  denied: string | null;
  dataset: string;
}) {
  const [view, setView] = useState<View>('notebook');
  const [mode, setMode] = useState<WalkthroughMode>('complete');
  const [notes, setNotes] = useState('');
  const evaluationHeading = useRef<HTMLHeadingElement>(null);
  const focusEvaluation = useRef(false);
  useEffect(() => {
    if (view === 'evaluation' && focusEvaluation.current) {
      focusEvaluation.current = false;
      evaluationHeading.current?.focus();
    }
  }, [view]);
  const [state, dispatch] = useReducer(runReducer, initialRunState);
  const run = state.current;
  const busy = activeRun(run?.status);
  useEffect(() => {
    if (!run || !busy) return;
    if (denied) {
      dispatch({ type: 'cancel', id: run.id });
      return;
    }
    const timer = setTimeout(() => dispatch({ type: 'advance', id: run.id }), 900);
    return () => clearTimeout(timer);
  }, [run, busy, denied]);

  const complete = run?.status === 'completed' && !denied;
  return (
    <section className="experiment-workbench" aria-label="Browser research workspace">
      <div className="experiment-workbench-heading">
        <div>
          <div className="research-inline">
            <Cpu size={21} aria-hidden="true" />
            <h3>Browser research workspace</h3>
          </div>
          <p className="muted-copy">
            Inspect, prepare and replay a fictional experiment without downloads.
          </p>
        </div>
        <Badge tone="info">Local simulation</Badge>
      </div>
      {denied && <Alert title="Read-only workspace">{denied}</Alert>}
      <div className="experiment-workbench-grid">
        <aside className="experiment-setup">
          <h4>Experiment setup</h4>
          {!denied && (
            <>
              <Field id="walkthrough-mode" label="Walkthrough scenario">
                <Select
                  id="walkthrough-mode"
                  value={mode}
                  disabled={busy}
                  onChange={(event) => setMode(event.target.value as WalkthroughMode)}
                >
                  <option value="complete">Complete walkthrough</option>
                  <option value="interrupted">Simulate interruption</option>
                </Select>
              </Field>
              <Button
                disabled={busy}
                onClick={() => dispatch({ type: 'start', mode, allowed: !denied })}
              >
                <Play size={15} aria-hidden="true" />{' '}
                {busy ? 'Simulation running' : run ? 'Run again' : 'Run simulation'}
              </Button>
              {busy && run && (
                <Button
                  variant="secondary"
                  onClick={() => dispatch({ type: 'cancel', id: run.id })}
                >
                  <Square size={15} aria-hidden="true" /> Cancel simulation
                </Button>
              )}
            </>
          )}
          <dl>
            <div>
              <dt>Baseline snapshot</dt>
              <dd>
                {e.baseline.label} · v{e.baseline.version}
              </dd>
            </div>
            <div>
              <dt>Dataset</dt>
              <dd>{dataset || 'Not defined'}</dd>
            </div>
            <div>
              <dt>Target metric</dt>
              <dd>{e.metric || 'Not defined'}</dd>
            </div>
            <div>
              <dt>Success criteria</dt>
              <dd>{e.criterion || 'Not defined'}</dd>
            </div>
          </dl>
          <div className="experiment-runtime">
            <strong>Browser preview</strong>
            <p>0 GPU allocation · No charges</p>
            <p>Approved metadata is read-only.</p>
          </div>
        </aside>
        <div className="experiment-editor">
          <div role="group" aria-label="Workspace view" className="experiment-editor-tabs">
            {views.map(({ id, label, icon: Icon }) => (
              <Button
                key={id}
                size="sm"
                variant={id === view ? 'secondary' : 'ghost'}
                aria-pressed={id === view}
                onClick={() => setView(id)}
              >
                <Icon size={15} aria-hidden="true" /> {label}
              </Button>
            ))}
          </div>
          {view === 'notebook' && (
            <div className="experiment-editor-body">
              <div>
                <h4>Research notebook</h4>
                <p className="muted-copy">
                  Predefined walkthrough cells, not executable Python or a terminal.
                </p>
              </div>
              {walkthroughSteps.map((step, index) => (
                <div className="experiment-cell" key={step}>
                  <div className="experiment-cell-label">
                    <span>Cell {index + 1}</span>
                    {run && run.step > index ? (
                      <CircleCheck size={16} aria-label="Replayed" />
                    ) : (
                      <span>Planned</span>
                    )}
                  </div>
                  <strong>{step}</strong>
                  <code>
                    {
                      [
                        'inspect(baseline_metadata)',
                        'summarize(example_parameter_fixture)',
                        'compare(example_evaluation_fixture)',
                      ][index]
                    }
                  </code>
                </div>
              ))}
              {!denied && (
                <Field id="research-session-notes" label="Session notes">
                  <Textarea
                    id="research-session-notes"
                    value={notes}
                    maxLength={1500}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={3}
                    placeholder="Record fictional observations. Notes reset on navigation."
                  />
                </Field>
              )}
            </div>
          )}
          {view === 'parameters' && (
            <div className="experiment-editor-body">
              <h4>Parameter inspection</h4>
              <p className="muted-copy">
                Illustrative tensor shapes and statistics. These are invented and unrelated to the
                selected model’s actual weights.
              </p>
              {[
                ['Embedding example', '256 × 64', '−0.04 to 0.04'],
                ['Attention example', '64 × 64', '−0.12 to 0.12'],
                ['Projection example', '64 × 256', '−0.08 to 0.08'],
              ].map(([label, shape, range]) => (
                <div className="experiment-cell" key={label}>
                  <strong>{label}</strong>
                  <code>Shape: {shape}</code>
                  <p className="muted-copy">Illustrative range: {range}</p>
                </div>
              ))}
              <p className="muted-copy">
                No model files, tensors, remote Python kernel or weight export is available.
              </p>
            </div>
          )}
          {view === 'evaluation' && (
            <div className="experiment-editor-body">
              <h4 ref={evaluationHeading} tabIndex={-1}>
                Evaluation preview
              </h4>
              <p className="muted-copy">
                The walkthrough comparison uses invented example scores, not your experiment metric
                or validated evidence.
              </p>
              {complete ? (
                <>
                  <div className="experiment-comparison">
                    {[
                      ['Baseline example', '82'],
                      ['Candidate example', '84'],
                    ].map(([label, score]) => (
                      <div key={label}>
                        <span>{label}</span>
                        <strong>
                          {score}
                          <small>/100</small>
                        </strong>
                        <progress
                          className="ui-progress-track"
                          value={Number(score)}
                          max={100}
                          aria-label={label}
                        />
                      </div>
                    ))}
                  </div>
                  <Field
                    id="walkthrough-report"
                    label="Local reproducibility summary (copy text if needed)"
                  >
                    <Textarea
                      id="walkthrough-report"
                      rows={6}
                      readOnly
                      value={`Synthetic walkthrough #${run.id}\nBaseline: ${e.baseline.label} v${e.baseline.version}\nDataset: ${dataset}\nIllustrative scores: 82/100 vs 84/100; not measured.\nNo model or dataset contents accessed.\nSession notes: ${notes || 'None'}`}
                    />
                  </Field>
                  <Alert title="Separate research record">
                    This summary is not submitted as evidence. Record limitations and results
                    separately for independent review.
                  </Alert>
                </>
              ) : (
                <p className="experiment-empty">
                  Complete a successful simulation to inspect example output.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="experiment-run-panel">
        <div className="experiment-run-heading">
          <div className="research-inline">
            <Terminal size={18} aria-hidden="true" />
            <h4>Run output</h4>
          </div>
          <div role="status">
            <Badge
              tone={
                run?.status === 'completed'
                  ? 'success'
                  : run?.status === 'failed'
                    ? 'danger'
                    : 'neutral'
              }
            >
              {run ? `Run ${run.id} · ${states[run.status]}` : 'Ready · No run'}
            </Badge>
          </div>
        </div>
        <Progress value={runProgress(run)} label="Walkthrough progress" />
        <div className="experiment-console" aria-label="Synthetic run logs">
          {run ? (
            runLog(run).map((line, i) => (
              <p key={i}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                {line}
              </p>
            ))
          ) : (
            <p>Start a simulation to see local progress. Nothing runs on a server.</p>
          )}
        </div>
        {run?.status === 'failed' && (
          <Alert tone="warning" title="Simulated interruption">
            Switch to the complete walkthrough and run again. No evidence was recorded.
          </Alert>
        )}
        {complete && view !== 'evaluation' && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              focusEvaluation.current = true;
              setView('evaluation');
            }}
          >
            Inspect example output
          </Button>
        )}
        {state.history.length > 0 && (
          <details>
            <summary>Previous local runs ({state.history.length})</summary>
            <ul className="dataset-simple-list">
              {state.history.map((past) => (
                <li key={past.id}>
                  Run {past.id} · {states[past.status]}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}
