'use client';
import { useState } from 'react';
import { Button, Card, TextField } from '@neumae/ui';
import { calculateShare, example, type ShareInputs } from '../domain/policy';
const money = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
const format = (n: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n);
const percent = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 6 }).format(n);
export function ShareCalculator() {
  const [values, setValues] = useState<ShareInputs>(example);
  const result = calculateShare(values);
  const pool = result.ok ? result.value.pool : result.pool;
  const weighted = result.ok ? result.value.weighted : result.weighted;
  const field = (key: keyof ShareInputs, label: string) => (
    <TextField
      id={`share-${key}`}
      label={label}
      type="number"
      min="0"
      max="1000000000000000"
      step="any"
      value={values[key]}
      onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
    />
  );
  return (
    <Card className="ai-calculator">
      <div className="ai-section-heading compact">
        <div>
          <h3>Explore a distribution example</h3>
          <p>Adjust the EDS and weighted contribution points.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setValues(example)}>
          Reset example
        </Button>
      </div>
      <div className="ai-calculator-grid">
        <div className="ai-fields">
          {field('eds', 'Annual eligible distributable surplus (USD)')}
          <p className="ai-small">
            Starting example: $1B revenue × hypothetical 25% EDS margin. Not a forecast.
          </p>
          <div className="ai-three-fields">
            {field('current', 'Current year')}
            {field('prior', 'Previous year')}
            {field('earlier', 'Two years earlier')}
          </div>
          {field('cohort', 'Total eligible weighted cohort points')}
          <p className="ai-small">Includes your own weighted points.</p>
        </div>
        <div className="ai-calculator-result" aria-live="polite">
          <dl>
            <div>
              <dt>Annual contributor pool</dt>
              <dd>{pool === undefined ? '—' : money(pool)}</dd>
            </div>
            <div>
              <dt>Your weighted points</dt>
              <dd>{weighted === undefined ? '—' : format(weighted)}</dd>
            </div>
            <div>
              <dt>Your share of cohort</dt>
              <dd>{result.ok ? percent(result.value.ratio) : '—'}</dd>
            </div>
          </dl>
          <div className="ai-calculator-total">
            <span>Illustrative individual distribution</span>
            <strong data-testid="share-payment">
              {result.ok ? money(result.value.payment) : '—'}
            </strong>
          </div>
          {!result.ok && (
            <p className="ai-validation" role="alert">
              {result.message}
            </p>
          )}
        </div>
      </div>
      <p className="ai-small">
        Illustrative USD figures only. No actual balance, future profit or payout is guaranteed.
      </p>
    </Card>
  );
}
