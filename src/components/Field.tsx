import { useId, type LabelHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from '../lib/utils';

export function Field({ id, label, error, children, required }: { id: string; label: string; error?: string | null; children: React.ReactNode; required?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {required && <span aria-hidden="true" className="text-flame-600">*</span>}
      </label>
      {children}
      {error && <p id={`${id}-error`} className="err">{error}</p>}
    </div>
  );
}

export function TextInput({ label, error, required, id, ...props }: { label: string; error?: string | null; required?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const describedBy = [props['aria-describedby'], error && `${fieldId}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <Field id={fieldId} label={label} error={error} required={required}>
      <input
        {...props}
        id={fieldId}
        className={cx('input', error && 'input-error')}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
    </Field>
  );
}

export function SelectInput({ label, error, required, id, children, ...props }: { label: string; error?: string | null; required?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const describedBy = [props['aria-describedby'], error && `${fieldId}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <Field id={fieldId} label={label} error={error} required={required}>
      <select
        {...props}
        id={fieldId}
        className={cx('input', error && 'input-error')}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      >{children}</select>
    </Field>
  );
}

export function TextArea({ label, error, required, id, ...props }: { label: string; error?: string | null; required?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const describedBy = [props['aria-describedby'], error && `${fieldId}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <Field id={fieldId} label={label} error={error} required={required}>
      <textarea
        {...props}
        id={fieldId}
        className={cx('input min-h-[90px] resize-y', error && 'input-error')}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
    </Field>
  );
}

export function LabelText({ children, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className="label" {...props}>{children}</label>;
}
