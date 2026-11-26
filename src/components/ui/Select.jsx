import React from 'react';
import { cn } from './utils';

export function Select({
  id,
  label,
  options,
  placeholder,
  value,
  defaultValue,
  onChange,
  disabled = false,
  error,
  className,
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

      <select
        id={id}
        disabled={disabled}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        className={cn(
          'block w-full rounded-xl border border-border-primary bg-surface px-3.5 py-2.5 text-sm text-ink-primary transition-colors appearance-none cursor-pointer',
          'focus:border-brand-primary focus:ring-2 focus:ring-brand-primary focus:ring-offset-0 focus:outline-none',
          disabled && 'bg-canvas text-ink-muted cursor-not-allowed border-border-primary',
          hasError && 'border-semantic-danger focus:border-semantic-danger focus:ring-semantic-danger',
          className,
        )}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {error ? (
        <p role="alert" className="text-xs font-semibold text-semantic-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default Select;
