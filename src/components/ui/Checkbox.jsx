import React from 'react';
import { cn } from './utils';

export function Checkbox({
  id,
  label,
  checked = false,
  onChange,
  disabled = false,
  className,
  'data-testid': dataTestid,
  ...props
}) {
  return (
    <label
      className={cn(
        'inline-flex items-center gap-2 cursor-pointer rounded-xl border border-border-primary bg-surface px-3 py-2 text-sm font-semibold text-ink-primary transition-colors focus-within:border-brand-primary focus-within:ring-2 focus-within:ring-brand-primary focus-within:ring-offset-2',
        disabled && 'cursor-not-allowed opacity-60 border-border-primary',
        className,
      )}
      {...props}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        data-testid={dataTestid}
        className="h-4 w-4 rounded border-brand-primary text-brand-primary focus:ring-brand-primary checked:bg-brand-primary checked:border-brand-primary"
      />
      {label ? <span>{label}</span> : null}
    </label>
  );
}

export default Checkbox;
