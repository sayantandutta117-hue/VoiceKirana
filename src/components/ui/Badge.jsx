import React from 'react';
import { cn } from './utils';

const VARIANT_STYLES = {
  success: 'bg-semantic-success-bg text-semantic-success border border-semantic-success/20',
  warning: 'bg-semantic-warning-bg text-semantic-warning border border-semantic-warning/20',
  danger: 'bg-semantic-danger-bg text-semantic-danger border border-semantic-danger/20',
  info: 'bg-semantic-info-bg text-semantic-info border border-semantic-info/20',
  neutral: 'bg-ink-tertiary/10 text-ink-muted border border-ink-tertiary/20',
};

const SIZE_STYLES = {
  small: 'px-2 py-0.5 text-[10px] font-semibold',
  medium: 'px-2.5 py-1 text-xs font-semibold',
};

export function Badge({
  variant = 'neutral',
  size = 'medium',
  children,
  className,
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border whitespace-nowrap',
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      )}
    >
      {children}
    </span>
  );
}

export default Badge;
