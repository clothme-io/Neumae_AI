'use client';
import Link from 'next/link';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Field,
  Select,
  Textarea,
  TextField,
  buttonClass,
} from '@neumae/ui';
import {
  contributorDisciplines,
  type ContributorDiscipline,
  type ResearchSummary,
} from '@neumae/contracts';
import { disciplineNames, visibilityNames } from '../../domain/research';
export const researchPath = '/labs/research';
export const projectPath = (id: string) => researchPath + '/' + id;
export const idFor = () => crypto.randomUUID();
export const value = (data: FormData, name: string) => String(data.get(name) ?? '');
export type Feedback = { ok: boolean; message: string };
export function useFeedback() {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  function report(result: { ok: true; message: string } | { ok: false; error: string }) {
    setFeedback(
      result.ok ? { ok: true, message: result.message } : { ok: false, message: result.error },
    );
    return result.ok;
  }
  return { feedback, report };
}
export function FeedbackNotice({ feedback }: { feedback: Feedback | null }) {
  return feedback ? (
    <Alert tone={feedback.ok ? 'success' : 'danger'} announce title={feedback.message} />
  ) : null;
}
export function ResearchNotice() {
  return (
    <Alert title="Research development preview">
      Use fictional information only. Changes stay in this browser session and reset on refresh or
      identity change. No shared backend, uploads, model weights, compute, official validation or
      rewards are connected.
    </Alert>
  );
}
export function ResearchNav() {
  return (
    <nav className="contributor-links" aria-label="Research navigation">
      <Link href={researchPath}>Discover projects</Link>
      <Link href={researchPath + '/mine'}>My projects</Link>
      <Link href={researchPath + '/new'}>Create project</Link>
    </nav>
  );
}
export function ProjectBadges({ p }: { p: ResearchSummary }) {
  return (
    <div className="contributor-badges">
      <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>
        {p.status === 'active' ? 'Active' : 'Archived'}
      </Badge>
      <Badge>{visibilityNames[p.visibility]}</Badge>
      <Badge>{p.category}</Badge>
    </div>
  );
}
export function DisciplineFields({ initial = [] }: { initial?: readonly ContributorDiscipline[] }) {
  const prefix = useId();
  return (
    <fieldset className="research-fieldset">
      <legend>Requested contribution disciplines</legend>
      <div className="research-inline">
        {contributorDisciplines.map((d) => (
          <label key={d} className="contributor-checkbox" htmlFor={prefix + d}>
            <Checkbox
              id={prefix + d}
              name="disciplines"
              value={d}
              defaultChecked={initial.includes(d)}
            />
            {disciplineNames[d]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function disciplines(data: FormData) {
  return data.getAll('disciplines').map(String) as ContributorDiscipline[];
}
export function Text({
  name,
  label,
  initial = '',
  long = false,
  required = true,
  max = 1500,
}: {
  name: string;
  label: string;
  initial?: string;
  long?: boolean;
  required?: boolean;
  max?: number;
}) {
  const id = useId();
  return long ? (
    <Field label={label} id={id} required={required}>
      <Textarea
        id={id}
        name={name}
        defaultValue={initial}
        rows={3}
        required={required}
        maxLength={max}
      />
    </Field>
  ) : (
    <TextField
      id={id}
      name={name}
      label={label}
      defaultValue={initial}
      required={required}
      maxLength={max}
    />
  );
}
export function Choice({
  name,
  label,
  options,
  initial,
  required = true,
}: {
  name: string;
  label: string;
  options: readonly { value: string; label: string }[];
  initial?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required}>
      <Select id={id} name={name} defaultValue={initial} required={required}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}
export function FormCard({
  title,
  children,
  submit,
  onSubmit,
  reset = false,
}: {
  title: string;
  children: ReactNode;
  submit: string;
  onSubmit: (data: FormData) => boolean;
  reset?: boolean;
}) {
  function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const ok = onSubmit(new FormData(form));
    if (ok && reset) form.reset();
  }
  return (
    <Card className="research-form-card">
      <h2>{title}</h2>
      <form className="contributor-form" onSubmit={handle}>
        {children}
        <Button type="submit">{submit}</Button>
      </form>
    </Card>
  );
}
export function BackToProjects() {
  return (
    <Link className={buttonClass('secondary')} href={researchPath}>
      Back to research
    </Link>
  );
}
