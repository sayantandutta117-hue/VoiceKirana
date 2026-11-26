import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Badge from './Badge';

describe('Badge', () => {
  it('renders children', () => {
    render(<Badge>Active</Badge>);
    expect(screen.getByText(/Active/i)).toBeInTheDocument();
  });

  it('applies success variant', () => {
    render(<Badge variant="success">Normal</Badge>);
    expect(screen.getByText(/Normal/i)).toHaveClass('bg-semantic-success-bg');
  });

  it('applies warning variant', () => {
    render(<Badge variant="warning">Nearing</Badge>);
    expect(screen.getByText(/Nearing/i)).toHaveClass('bg-semantic-warning-bg');
  });

  it('applies danger variant', () => {
    render(<Badge variant="danger">Exceeded</Badge>);
    expect(screen.getByText(/Exceeded/i)).toHaveClass('bg-semantic-danger-bg');
  });

  it('applies info variant', () => {
    render(<Badge variant="info">Info</Badge>);
    expect(screen.getByText(/Info/i)).toHaveClass('bg-semantic-info-bg');
  });

  it('applies neutral variant', () => {
    render(<Badge variant="neutral">Neutral</Badge>);
    expect(screen.getByText(/Neutral/i)).toHaveClass('bg-ink-tertiary/10');
  });

  it('applies small size', () => {
    render(<Badge size="small">Small</Badge>);
    expect(screen.getByText(/Small/i)).toHaveClass('text-[10px]');
  });

  it('applies medium size by default', () => {
    render(<Badge>Medium</Badge>);
    expect(screen.getByText(/Medium/i)).toHaveClass('text-xs');
  });
});
