import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Button from './Button';

describe('Button', () => {
  it('renders children and default variant', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument();
  });

  it('applies variant styles', () => {
    render(<Button variant="danger">Delete</Button>);
    const btn = screen.getByRole('button', { name: /Delete/i });
    expect(btn).toHaveClass('bg-semantic-danger');
  });

  it('applies size styles', () => {
    render(<Button size="large">Large</Button>);
    const btn = screen.getByRole('button', { name: /Large/i });
    expect(btn).toHaveClass('px-6');
  });

  it('disables button when disabled prop is set', () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole('button', { name: /Disabled/i })).toBeDisabled();
  });

  it('shows loading state and disables click', () => {
    const onClick = vi.fn();
    render(<Button loading onClick={onClick}>Loading</Button>);
    const btn = screen.getByRole('button', { name: /Loading/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click me</Button>);
    fireEvent.click(screen.getByRole('button', { name: /Click me/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('supports type submit', () => {
    render(<Button type="submit">Submit</Button>);
    expect(screen.getByRole('button', { name: /Submit/i })).toHaveAttribute('type', 'submit');
  });
});
