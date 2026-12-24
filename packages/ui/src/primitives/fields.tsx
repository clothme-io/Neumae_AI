import type { ComponentPropsWithRef, ReactNode } from 'react';
export function Input({ className = '', ...props }: ComponentPropsWithRef<'input'>) {
  return <input className={`ui-input ${className}`} {...props} />;
}
export function Select({ className = '', ...props }: ComponentPropsWithRef<'select'>) {
  return <select className={`ui-input ${className}`} {...props} />;
}
export function Textarea({ className = '', ...props }: ComponentPropsWithRef<'textarea'>) {
  return <textarea className={`ui-input ui-textarea ${className}`} {...props} />;
}
export function Checkbox({
  className = '',
  ...props
}: Omit<ComponentPropsWithRef<'input'>, 'type'>) {
  return <input {...props} type="checkbox" className={`ui-checkbox ${className}`} />;
}
export function Switch({
  className = '',
  ...props
}: Omit<ComponentPropsWithRef<'input'>, 'type' | 'role'>) {
  return <input {...props} role="switch" type="checkbox" className={`ui-switch ${className}`} />;
}
export function fieldDescriptionIds(id: string, hint?: ReactNode, error?: ReactNode) {
  return (
    [
      hint != null && hint !== false ? `${id}-hint` : null,
      error != null && error !== false ? `${id}-error` : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined
  );
}
export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="ui-field">
      <label className="ui-field-label" htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint != null && hint !== false && (
        <p className="ui-field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error != null && error !== false && (
        <p className="ui-field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
export type TextFieldProps = Omit<ComponentPropsWithRef<'input'>, 'id' | 'aria-describedby'> & {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
};
export function TextField({ id, label, hint, error, required, ...props }: TextFieldProps) {
  return (
    <Field id={id} label={label} hint={hint} error={error} required={required}>
      <Input
        {...props}
        id={id}
        required={required}
        aria-describedby={fieldDescriptionIds(id, hint, error)}
        aria-invalid={error != null && error !== false ? true : props['aria-invalid']}
      />
    </Field>
  );
}
