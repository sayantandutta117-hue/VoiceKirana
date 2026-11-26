import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Input from './Input';

describe('Input', () => {
  it('renders label and input', () => {
    render(<Input id="email" label="Email Address" placeholder="shop@example.com" />);
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/shop@example.com/i)).toBeInTheDocument();
  });

  it('shows error message when error prop is set', () => {
    render(<Input id="amount" label="Amount" error="Invalid amount" />);
    expect(screen.getByText(/Invalid amount/i)).toBeInTheDocument();
  });

  it('disables input when disabled prop is set', () => {
    render(<Input id="name" label="Name" disabled />);
    expect(screen.getByLabelText(/Name/i)).toBeDisabled();
  });

  it('calls onChange with value', () => {
    const onChange = vi.fn();
    render(<Input id="desc" label="Description" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Description/i), { target: { value: 'Milk sale' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('renders helper text', () => {
    render(<Input id="date" label="Date" helperText="YYYY-MM-DD format" />);
    expect(screen.getByText(/YYYY-MM-DD format/i)).toBeInTheDocument();
  });

  it('does not render label when not provided', () => {
    render(<Input id="no-label" data-testid="no-label-input" />);
    expect(screen.queryByLabelText(/no-label/i)).toBeNull();
    expect(screen.getByTestId('no-label-input')).toBeInTheDocument();
  });
});
