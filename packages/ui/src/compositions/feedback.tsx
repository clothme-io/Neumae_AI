import type { ReactNode } from 'react';
import type { Tone } from '../primitives/surface';
import { Card } from '../primitives/surface';
export function Alert({
  tone = 'info',
  title,
  children,
  icon,
  announce = false,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  announce?: boolean;
}) {
  return (
    <div
      className={`ui-alert ui-alert--${tone}`}
      role={announce ? (tone === 'danger' ? 'alert' : 'status') : undefined}
    >
      {icon && (
        <span aria-hidden="true" className="ui-alert-icon">
          {icon}
        </span>
      )}
      <div>
        <div className="ui-alert-title">{title}</div>
        {children && <div className="ui-alert-description">{children}</div>}
      </div>
    </div>
  );
}
export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="ui-empty">
      {icon && (
        <div className="ui-empty-icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </Card>
  );
}
export function Progress({ value, label }: { value: number; label: string }) {
  const normalized = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return (
    <div className="ui-progress">
      <div className="ui-progress-label">
        <span>{label}</span>
        <strong>{Math.round(normalized)}%</strong>
      </div>
      <progress className="ui-progress-track" aria-label={label} value={normalized} max={100} />
    </div>
  );
}
