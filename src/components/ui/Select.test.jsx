import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Select from './Select';

describe('Select', () => {
  const options = [
    { value: 'cash', label: 'Cash' },
    { value: 'upi', label: 'UPI' },
    { value: 'card', label: 'Card' },
  ];

  it('renders label and select with options', () => {
    render(<Select id="payment" label="Payment Method" options={options} />);
    expect(screen.getByLabelText(/Payment Method/i)).toBeInTheDocument();
    const select = screen.getByLabelText(/Payment Method/i);
    expect(select).toHaveValue('cash');
  });

  it('renders placeholder option', () => {
    render(<Select id="category" label="Category" placeholder="Select category" options={options} />);
    expect(screen.getByText(/Select category/i)).toBeInTheDocument();
  });

  it('sets selected value', () => {
    render(<Select id="type" label="Type" options={options} value="upi" />);
    expect(screen.getByLabelText(/Type/i)).toHaveValue('upi');
  });

  it('calls onChange with selected value', () => {
    const onChange = vi.fn();
    render(<Select id="method" label="Method" options={options} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/Method/i), { target: { value: 'card' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('disables select when disabled prop is set', () => {
    render(<Select id="period" label="Period" options={options} disabled />);
    expect(screen.getByLabelText(/Period/i)).toBeDisabled();
  });

  it('shows error state', () => {
    render(<Select id="cat" label="Category" options={options} error="Required" />);
    expect(screen.getByText(/Required/i)).toBeInTheDocument();
  });
});
