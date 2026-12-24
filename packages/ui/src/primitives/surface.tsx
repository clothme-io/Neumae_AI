import type { ComponentPropsWithRef, ReactNode } from 'react';
export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export function Card({ className = '', ...props }: ComponentPropsWithRef<'section'>) {
  return <section className={`ui-card ${className}`} {...props} />;
}
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`ui-badge ui-badge--${tone}`}>{children}</span>;
}
export function Divider() {
  return <hr className="ui-divider" />;
}
export function Skeleton({ className = '', ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={`ui-skeleton ${className}`} aria-hidden="true" {...props} />;
}
