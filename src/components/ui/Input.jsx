import React from 'react';
import { cn } from './utils';

export function Input({
  id,
  label,
  helperText,
  error,
  disabled = false,
  value,
  defaultValue,
  onChange,
  type = 'text',
  placeholder,
  className,
  'data-testid': dataTestid,
  ...props
}) {
  const hasError = Boolean(error);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="block text-sm font-semibold text-ink-primary"
        >
          {label}
        </label>
      ) : null}

      <input
        id={id}
        type={type}
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        placeholder={placeholder}
        data-testid={dataTestid}
        className={cn(
          'block w-full rounded-xl border border-border-primary bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder-ink-muted transition-colors',
          'focus:border-brand-primary focus:ring-2 focus:ring-brand-primary focus:ring-offset-0 focus:outline-none',
          disabled && 'bg-canvas text-ink-muted cursor-not-allowed border-border-primary',
          hasError && 'border-semantic-danger focus:border-semantic-danger focus:ring-semantic-danger',
          className,
        )}
        {...props}
      />

      {helperText && !hasError ? (
        <p className="text-xs text-ink-tertiary">{helperText}</p>
      ) : null}

      {hasError ? (
        <p role="alert" className="text-xs font-semibold text-semantic-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default Input;
