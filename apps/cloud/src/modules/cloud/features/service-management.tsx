'use client';
import { useState } from 'react';
import { Alert, Button, Card, Field, Select } from '@neumae/ui';
import {
  applySimulatedAction,
  initialSimulatedService,
  type SimulatedAction,
  type SimulatedService,
} from '../domain/service-management';
export function ServiceManagement() {
  const [show, setShow] = useState(false);
  return (
    <Card className="cloud-service-detail">
      <h2>Manage service</h2>
      <Alert title="Live service controls unavailable">
        Start, stop, restart, resize and delete require a provisioned resource, provider support and
        verified permissions. Stopping may not stop storage, committed capacity or backup charges.
      </Alert>
      {show ? (
        <ExampleManagement onClose={() => setShow(false)} />
      ) : (
        <Button variant="secondary" onClick={() => setShow(true)}>
          Explore example controls
        </Button>
      )}
    </Card>
  );
}
function ExampleManagement({ onClose }: { onClose: () => void }) {
  const [service, setService] = useState(initialSimulatedService);
  const [size, setSize] = useState<SimulatedService['size']>('Medium');
  const [confirm, setConfirm] = useState(false);
  function act(action: SimulatedAction) {
    setConfirm(false);
    setService((current) => applySimulatedAction(current, action));
  }
  return (
    <div className="page-stack">
      <Alert title="Fictional service controls">
        This independent example cannot change or delete a saved plan or actual resource.
      </Alert>
      <dl className="cloud-plan-summary" aria-live="polite">
        <div>
          <dt>Example status</dt>
          <dd>{service.status}</dd>
        </div>
        <div>
          <dt>Example size</dt>
          <dd>{service.size}</dd>
        </div>
      </dl>
      <div className="cloud-project-tabs" role="group" aria-label="Example service controls">
        <Button
          variant="secondary"
          disabled={service.status !== 'stopped'}
          onClick={() => act({ type: 'start' })}
        >
          Start example
        </Button>
        <Button
          variant="secondary"
          disabled={service.status !== 'running'}
          onClick={() => act({ type: 'stop' })}
        >
          Stop example
        </Button>
        <Button
          variant="secondary"
          disabled={service.status !== 'running'}
          onClick={() => act({ type: 'restart' })}
        >
          Restart example
        </Button>
      </div>
      <Field id="example-resize" label="Example size">
        <Select
          id="example-resize"
          disabled={service.status !== 'stopped'}
          value={size}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'Small' || v === 'Medium' || v === 'Large') setSize(v);
          }}
        >
          <option>Small</option>
          <option>Medium</option>
          <option>Large</option>
        </Select>
      </Field>
      <Button
        variant="secondary"
        disabled={service.status !== 'stopped' || size === service.size}
        onClick={() => act({ type: 'resize', size })}
      >
        Resize example
      </Button>
      <Button
        variant="danger"
        disabled={service.status !== 'stopped'}
        onClick={() => setConfirm(true)}
      >
        Delete example
      </Button>
      {confirm && (
        <Alert title="Confirm fictional deletion">
          Real deletion would require dependency, retained data, backup and billing checks.{' '}
          <div className="cloud-plan-actions">
            <Button variant="danger" onClick={() => act({ type: 'delete' })}>
              Confirm example deletion
            </Button>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
          </div>
        </Alert>
      )}
      <div aria-live="polite">
        {service.activity.map((event, index) => (
          <p key={index}>{event}</p>
        ))}
      </div>
      <Button variant="ghost" onClick={onClose}>
        Close example controls
      </Button>
    </div>
  );
}
