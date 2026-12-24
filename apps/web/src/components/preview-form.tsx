'use client';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Card, Field, Select, Textarea, TextField } from '@neumae/ui';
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
