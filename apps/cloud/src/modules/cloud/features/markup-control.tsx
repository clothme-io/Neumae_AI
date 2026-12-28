'use client';
import { Button, TextField } from '@neumae/ui';
import {
  markupBasisPoints,
  presetMarkups,
  minimumMarkupPercent,
} from '../domain/transparent-pricing';
export function MarkupControl({
  id,
  value,
  onChange,
  label = 'Neumae markup (%)',
  hint = 'The minimum is 10% of the provider cost. Choose more if you want to support Neumae. Preview accepts up to 1,000%.',
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string;
}) {
  return (
    <div className="cloud-service-detail">
      <TextField
        id={id}
        label={label}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        hint={hint}
        error={
          markupBasisPoints(value) === undefined
            ? 'Enter at least 10%, up to 1,000%, with no more than two decimal places.'
            : undefined
        }
      />
      <div className="cloud-project-tabs" role="group" aria-label="Markup presets">
        {presetMarkups.map((p) => (
          <Button
            key={p}
            variant="secondary"
            aria-pressed={p === value}
            onClick={() => onChange(p)}
          >
            {p}%{p === minimumMarkupPercent ? ' minimum' : ''}
          </Button>
        ))}
      </div>
    </div>
  );
}
