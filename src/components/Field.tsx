import { LabelHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cx } from '../lib/utils';

export function Field({ label, error, children, required }: { label: string; error?: string | null; children: React.ReactNode; required?: boolean }) {
  return (
    <div>
      <span className="label">
        {label} {required && <span className="text-flame-600">*</span>}
      </span>
      {children}
      {error && <p className="err">{error}</p>}
    </div>
  );
}

export function TextInput({ label, error, required, ...props }: { label: string; error?: string | null; required?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} error={error} required={required}>
      <input className={cx('input', error && 'input-error')} {...props} />
    </Field>
  );
}

export function SelectInput({ label, error, required, children, ...props }: { label: string; error?: string | null; required?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} error={error} required={required}>
      <select className={cx('input', error && 'input-error')} {...props}>{children}</select>
    </Field>
  );
}

export function TextArea({ label, error, required, ...props }: { label: string; error?: string | null; required?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} error={error} required={required}>
      <textarea className={cx('input min-h-[90px] resize-y', error && 'input-error')} {...props} />
    </Field>
  );
}

export function LabelText({ children, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className="label" {...props}>{children}</label>;
}
