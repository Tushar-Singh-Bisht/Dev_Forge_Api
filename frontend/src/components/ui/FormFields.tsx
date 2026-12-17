import React, { useId } from 'react';
import { clsx } from 'clsx';

const baseFieldClass =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60';

interface FieldWrapperProps {
  label?: string;
  error?: string;
  hint?: string;
  id?: string;
  children: React.ReactNode;
}

function FieldWrapper({ label, error, hint, id, children }: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {label}
        </label>
      )}
      {children}
      {error && (
        <p role="alert" className="text-xs text-rose-500">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, className, id, ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldWrapper label={label} error={error} hint={hint} id={fieldId}>
      <input
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={clsx(baseFieldClass, error && 'border-rose-500 focus:border-rose-500', className)}
        {...props}
      />
    </FieldWrapper>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Textarea({ label, error, hint, className, id, ...props }: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldWrapper label={label} error={error} hint={hint} id={fieldId}>
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={clsx(baseFieldClass, error && 'border-rose-500', className)}
        {...props}
      />
    </FieldWrapper>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Select({ label, error, hint, className, id, children, ...props }: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldWrapper label={label} error={error} hint={hint} id={fieldId}>
      <select
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={clsx(baseFieldClass, error && 'border-rose-500', className)}
        {...props}
      >
        {children}
      </select>
    </FieldWrapper>
  );
}
