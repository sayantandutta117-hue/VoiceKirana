import React from 'react';
import { cn } from './utils';

export function Card({
  children,
  className,
  padding = 'p-6',
  ...props
}) {
  return (
    <section
      className={cn(
        'vk-card',
        padding,
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export default Card;
