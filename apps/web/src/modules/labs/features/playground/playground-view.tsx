'use client';
import { useEffect, useReducer, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Square,
  RotateCcw,
  FlaskConical,
  ArrowLeft,
  SlidersHorizontal,
  Copy,
  Check,
  Terminal,
  MessageSquare,
  Lock,
} from 'lucide-react';
import { Alert, Badge, Button, Card, Field, Select, Textarea } from '@neumae/ui';
import type { PlaygroundModel, PlaygroundScenario, PlaygroundRequest } from '@neumae/contracts';
import {
  promptPresets,
  modelKey,
  scenarios,
  runReducer,
  initialRun,
  validateRun,
} from '../../domain/playground';
import type { createPlaygroundUseCases } from '../../application/use-cases/playground';
type Service = ReturnType<typeof createPlaygroundUseCases>;
export function PlaygroundView({
  models,
  initialModel,
  service,
  invalidSelection,
}: {
  models: readonly PlaygroundModel[];
  initialModel: PlaygroundModel | null;
  service: Service;
  invalidSelection: boolean;
}) {
  const [selected, setSelected] = useState(initialModel ? modelKey(initialModel) : '');
  const [prompt, setPrompt] = useState('');
  const [presetId, setPresetId] = useState<string | null>(null);
  const [temperature, setTemperature] = useState(0.7);
  const [maxOutputTokens, setMaxOutputTokens] = useState(256);
  const [scenario, setScenario] = useState<PlaygroundScenario>('success');
  const [run, dispatch] = useReducer(runReducer, initialRun);
  const [inputError, setInputError] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [lastRequest, setLastRequest] = useState<PlaygroundRequest | null>(null);
  const active = useRef<AbortController | null>(null);
  const model = models.find((m) => modelKey(m) === selected);
  const running = run.phase === 'running';
  const presets = promptPresets.filter((p) => p.capability === model?.capability);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  function cancel() {
    active.current?.abort();
    active.current = null;
    dispatch({ type: 'cancel' });
  }
  function reset() {
    active.current?.abort();
    active.current = null;
    dispatch({ type: 'reset' });
    setLastRequest(null);
    setInputError('');
    setCopied(false);
    setCopyError(false);
  }
  function changeModel(value: string) {
    reset();
    setSelected(value);
    setPrompt('');
    setPresetId(null);
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!model || active.current) return;
    const request: PlaygroundRequest = {
      modelId: model.modelId,
      version: model.version,
      prompt,
      presetId,
      temperature,
      maxOutputTokens,
      scenario,
    };
    const validation = validateRun(request, models);
    if (validation) {
      setInputError(validation.message);
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setInputError('');
    setCopied(false);
    setCopyError(false);
    setLastRequest(request);
    dispatch({ type: 'start' });
    for await (const event of service.run(request, models, controller.signal)) {
      if (active.current !== controller || controller.signal.aborted) return;
      if (event.type === 'delta') dispatch({ type: 'append', text: event.text });
      else if (event.type === 'completed') dispatch({ type: 'complete' });
      else dispatch({ type: 'fail', code: event.code, message: event.message });
    }
    if (active.current === controller) active.current = null;
  }
  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(run.output);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }
  return (
    <div className="page-stack playground-page">
      <Link className="text-link back-link" href="/labs/models">
        <ArrowLeft size={16} /> Model registry
      </Link>
      <header className="page-heading">
        <div>
          <h1>Model playground</h1>
          <p className="lead">
            Explore the model interaction experience with scripted responses and configuration
            controls.
          </p>
        </div>
        <Badge tone="info">Scripted preview</Badge>
      </header>
      <Alert title="No live inference" icon={<FlaskConical size={20} />}>
        All responses are fixed synthetic examples, not AI-generated. Parameters only record preview
        configuration. Never enter personal, confidential or proprietary information.
      </Alert>
      {invalidSelection && !model && (
        <Alert title="Model version not found" tone="warning">
          Select an available example from the model selector.
        </Alert>
      )}
      <div className="playground-grid">
        <Card className="playground-settings">
          <div className="release-section-title">
            <SlidersHorizontal size={20} />
            <h2>Configuration</h2>
          </div>
          <Field label="Model and version" id="playground-model">
            <Select
              id="playground-model"
              value={selected}
              onChange={(e) => changeModel(e.target.value)}
            >
              <option value="" disabled>
                Choose a model version
              </option>
              {models.map((m) => (
                <option key={modelKey(m)} value={modelKey(m)}>
                  {m.name} · v{m.version}
                  {!m.available ? ' (unavailable)' : ''}
                </option>
              ))}
            </Select>
          </Field>
          {model && (
            <>
              <div className="playground-model-status">
                <Badge>{model.capability}</Badge>
                <Badge tone={model.available ? 'info' : 'warning'}>
                  {model.available ? 'Scripted response' : 'Unavailable'}
                </Badge>
              </div>
              <Link
                className="text-link"
                href={
                  '/labs/models/' +
                  encodeURIComponent(model.modelId) +
                  '?version=' +
                  encodeURIComponent(model.version)
                }
              >
                View model documentation
              </Link>
            </>
          )}
          <Field
            id="temperature"
            label={`Temperature · ${temperature.toFixed(1)}`}
            hint="Preview configuration only"
          >
            <input
              className="playground-slider"
              type="range"
              id="temperature"
              min={0}
              max={2}
              step={0.1}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              disabled={running}
            />
          </Field>
          <Field id="max-output" label="Max output tokens" hint="Preview configuration only">
            <Select
              id="max-output"
              value={maxOutputTokens}
              onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
              disabled={running}
            >
              {[64, 128, 256, 512, 1024].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            id="scenario"
            label="Test scenario"
            hint="Exercise UI states without calling a service."
          >
            <Select
              id="scenario"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as PlaygroundScenario)}
              disabled={running}
            >
              {scenarios.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="playground-cost">
            <Lock size={17} />
            <div>
              <strong>Local preview</strong>
              <p>No compute, charges or model access.</p>
            </div>
          </div>
        </Card>
        <div className="playground-main">
          <Card className="playground-prompt">
            <div className="release-section-title">
              <MessageSquare size={20} />
              <h2>Prompt</h2>
            </div>
            <form className="playground-form" onSubmit={submit} noValidate>
              <div className="playground-presets">
                <span className="muted-copy">Sample prompts</span>
                <div>
                  {presets.map((p) => (
                    <Button
                      key={p.id}
                      variant={presetId === p.id ? 'secondary' : 'ghost'}
                      size="sm"
                      disabled={running || !model?.available}
                      onClick={() => {
                        setPresetId(p.id);
                        setPrompt(p.prompt);
                        setInputError('');
                      }}
                    >
                      {p.title}
                    </Button>
                  ))}
                </div>
              </div>
              <Field id="prompt" label="Your prompt" error={inputError || undefined}>
                <Textarea
                  id="prompt"
                  value={prompt}
                  maxLength={2000}
                  rows={6}
                  placeholder="Try a fictional prompt or choose an example…"
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    setPresetId(null);
                    setInputError('');
                  }}
                  aria-invalid={inputError ? true : undefined}
                  aria-describedby={inputError ? 'prompt-error' : undefined}
                  disabled={running || !model?.available}
                />
              </Field>
              <div className="playground-actions">
                <span className="muted-copy">{prompt.length}/2,000 characters</span>
                <div>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      reset();
                      setPrompt('');
                      setPresetId(null);
                    }}
                  >
                    <RotateCcw size={15} /> Clear
                  </Button>
                  {running ? (
                    <Button key="stop" variant="secondary" onClick={cancel}>
                      <Square size={14} /> Stop
                    </Button>
                  ) : (
                    <Button key="run" type="submit" disabled={!model?.available || !prompt.trim()}>
                      <Play size={15} /> Run preview
                    </Button>
                  )}
                </div>
              </div>
              {!model?.available && (
                <Alert title="Preview unavailable" tone="warning">
                  This example version or modality is not supported. Select an available text or
                  code example.
                </Alert>
              )}
            </form>
          </Card>
          <Card className="playground-response">
            <div className="release-section-title">
              <Terminal size={20} />
              <h2>Scripted response</h2>
              <Badge
                tone={
                  run.phase === 'completed'
                    ? 'success'
                    : run.phase === 'failed'
                      ? 'danger'
                      : run.phase === 'running'
                        ? 'info'
                        : 'neutral'
                }
              >
                {
                  {
                    idle: 'Ready',
                    running: 'Running',
                    completed: 'Completed',
                    cancelled: 'Stopped',
                    failed: 'Failed',
                  }[run.phase]
                }
              </Badge>
              {run.output && (
                <Button variant="ghost" size="sm" disabled={running} onClick={copyOutput}>
                  {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
                </Button>
              )}
            </div>
            <p className="sr-only" role="status">
              {run.phase === 'running'
                ? 'Scripted response running.'
                : run.phase === 'completed'
                  ? 'Scripted response completed.'
                  : run.phase === 'cancelled'
                    ? 'Preview stopped.'
                    : run.phase === 'failed'
                      ? 'Preview failed.'
                      : 'Ready to run preview.'}
            </p>
            {run.phase === 'failed' && (
              <Alert tone="danger" title={run.message} announce>
                Change the test scenario or retry.
              </Alert>
            )}
            {copyError && (
              <Alert title="Copy unavailable" tone="warning">
                Select the response text to copy it manually.
              </Alert>
            )}
            <div className="playground-output" role="region" aria-label="Scripted output">
              {run.output ? (
                <pre>{run.output}</pre>
              ) : (
                <div className="playground-empty">
                  <Terminal size={28} />
                  <p>
                    {running
                      ? 'Preparing scripted chunks…'
                      : run.phase === 'failed'
                        ? 'No output returned.'
                        : 'The scripted response will appear here.'}
                  </p>
                </div>
              )}
            </div>
            {lastRequest && (
              <dl className="playground-run-details">
                <div>
                  <dt>Model</dt>
                  <dd>
                    {models.find((m) => modelKey(m) === modelKey(lastRequest))?.name} · v
                    {lastRequest.version}
                  </dd>
                </div>
                <div>
                  <dt>Configured temperature</dt>
                  <dd>{lastRequest.temperature.toFixed(1)}</dd>
                </div>
                <div>
                  <dt>Configured output limit</dt>
                  <dd>{lastRequest.maxOutputTokens}</dd>
                </div>
                <div>
                  <dt>Measured usage</dt>
                  <dd>Not applicable</dd>
                </div>
              </dl>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
