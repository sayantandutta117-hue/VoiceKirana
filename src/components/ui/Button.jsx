import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './utils';

const VARIANT_STYLES = {
  primary:
    'bg-brand-primary text-white hover:bg-brand-dark focus-visible:ring-brand-primary focus-visible:ring-2 focus-visible:ring-offset-2 disabled:bg-ink-tertiary disabled:cursor-not-allowed disabled:opacity-60',
  secondary:
    'bg-brand-50 text-brand-dark hover:bg-brand-100 border border-brand-200 focus-visible:ring-brand-primary focus-visible:ring-2 focus-visible:ring-offset-2 disabled:bg-ink-tertiary disabled:cursor-not-allowed disabled:opacity-60',
  outline:
    'border border-border-primary text-ink-primary bg-surface hover:bg-canvas hover:border-border-secondary focus-visible:ring-brand-primary focus-visible:ring-2 focus-visible:ring-offset-2 disabled:bg-ink-tertiary disabled:cursor-not-allowed disabled:opacity-60',
  ghost:
    'text-ink-muted hover:bg-canvas hover:text-ink-primary focus-visible:ring-brand-primary focus-visible:ring-2 focus-visible:ring-offset-2 disabled:bg-ink-tertiary disabled:cursor-not-allowed disabled:opacity-60',
  danger:
    'bg-semantic-danger text-white hover:bg-red-600 focus-visible:ring-semantic-danger focus-visible:ring-2 focus-visible:ring-offset-2 disabled:bg-ink-tertiary disabled:cursor-not-allowed disabled:opacity-60',
};

const SIZE_STYLES = {
  small: 'px-3 py-1.5 text-xs font-semibold',
  medium: 'px-4 py-2 text-sm font-semibold',
  large: 'px-6 py-3 text-base font-semibold',
};

export function Button({
  children,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  onClick,
  className,
  type = 'button',
  startIcon,
  endIcon,
  ...props
}) {
  const baseStyles = 'inline-flex items-center gap-2 rounded-xl border-none transition-all duration-150 whitespace-nowrap focus:outline-none disabled:pointer-events-none';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={loading ? undefined : onClick}
      className={cn(
        baseStyles,
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : startIcon ? (
        startIcon
      ) : null}
      {children}
      {endIcon ? endIcon : null}
    </button>
  );
}

export default Button;
