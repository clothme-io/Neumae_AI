'use client';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CircleCheck, Plus, RotateCcw } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Field,
  Select,
  Switch,
  Textarea,
  TextField,
  fieldDescriptionIds,
} from '@neumae/ui';
export function Controls() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [environment, setEnvironment] = useState('development');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function runDemo() {
    if (timer.current) clearTimeout(timer.current);
    setBusy(true);
    setMessage('');
    timer.current = setTimeout(() => {
      setBusy(false);
      setMessage('Example action completed.');
      timer.current = null;
    }, 650);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Enter a project name.');
      setResult('');
      document.getElementById('demo-project-name')?.focus();
      return;
    }
    setError('');
    setResult(
      `${name.trim()} · ${environment} · ${enabled ? 'notifications on' : 'notifications off'}`,
    );
  }
  function reset() {
    setName('');
    setEnvironment('development');
    setDescription('');
    setEnabled(true);
    setConsent(false);
    setError('');
    setResult('');
  }
  return (
    <div className="workshop-stack">
      <Card className="workshop-section">
        <div className="workshop-section-heading">
          <div>
            <h2>Actions</h2>
            <p>Primary, secondary, ghost, destructive and loading states.</p>
          </div>
        </div>
        <div className="workshop-actions">
          <Button onClick={runDemo} loading={busy} loadingLabel="Working…">
            <Plus size={16} />
            Run example
          </Button>
          <Button variant="secondary" onClick={() => setMessage('Secondary action selected.')}>
            Secondary
          </Button>
          <Button variant="ghost" onClick={() => setMessage('Ghost action selected.')}>
            Ghost
          </Button>
          <Button
            variant="danger"
            onClick={() => setMessage('Example cleared. Nothing was deleted.')}
          >
            Clear example
          </Button>
          <Button disabled>Disabled</Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Reset action message"
            title="Reset action message"
            onClick={() => setMessage('')}
          >
            <RotateCcw size={17} />
          </Button>
        </div>
        {message && <Alert title={message} tone="neutral" announce />}
      </Card>
      <Card className="workshop-section">
        <div className="workshop-section-heading">
          <div>
            <h2>Form composition</h2>
            <p>Labels, accessible descriptions, validation and independent UI state.</p>
          </div>
        </div>
        <form className="workshop-form" onSubmit={submit} noValidate>
          <div className="workshop-grid">
            <TextField
              id="demo-project-name"
              label="Project name"
              placeholder="Example project"
              required
              hint="Use a synthetic name."
              value={name}
              error={error || undefined}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              maxLength={72}
            />
            <Field
              id="demo-environment"
              label="Environment"
              hint="Select a target for this example."
            >
              <Select
                id="demo-environment"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                aria-describedby={fieldDescriptionIds('demo-environment', 'hint')}
              >
                <option value="development">Development</option>
                <option value="staging">Staging</option>
                <option value="production">Production</option>
              </Select>
            </Field>
          </div>
          <Field id="demo-description" label="Description">
            <Textarea
              id="demo-description"
              placeholder="Explain what this project does…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={240}
            />
          </Field>
          <label className="workshop-choice">
            <span>
              <strong>Notifications</strong>
              <small>Example preference, held only in this screen.</small>
            </span>
            <Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          </label>
          <label className="workshop-check">
            <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} />I
            understand this is a local demo.
          </label>
          <div className="workshop-actions">
            <Button type="submit" disabled={!consent}>
              Validate example
            </Button>
            <Button variant="secondary" onClick={reset}>
              Reset form
            </Button>
          </div>
          {result && (
            <Alert
              tone="success"
              title="Example validated"
              icon={<CircleCheck size={18} />}
              announce
            >
              {result}. Nothing was sent to a server.
            </Alert>
          )}
        </form>
      </Card>
    </div>
  );
}
