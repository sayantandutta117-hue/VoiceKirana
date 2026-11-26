import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Checkbox from './Checkbox';

describe('Checkbox', () => {
  it('renders label and checkbox input', () => {
    render(<Checkbox id="terms" label="I agree to the terms" />);
    expect(screen.getByLabelText(/I agree to the terms/i)).toBeInTheDocument();
  });

  it('is unchecked by default', () => {
    render(<Checkbox id="auto" label="Auto-detect" />);
    expect(screen.getByLabelText(/Auto-detect/i)).not.toBeChecked();
  });

  it('is checked when checked prop is set', () => {
    render(<Checkbox id="auto" label="Auto-detect" checked />);
    expect(screen.getByLabelText(/Auto-detect/i)).toBeChecked();
  });

  it('toggles checked state on click', () => {
    const onChange = vi.fn();
    render(<Checkbox id="auto" label="Auto-detect" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/Auto-detect/i));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('disables checkbox when disabled prop is set', () => {
    render(<Checkbox id="auto" label="Auto-detect" disabled />);
    expect(screen.getByLabelText(/Auto-detect/i)).toBeDisabled();
  });

  it('does not render label when not provided', () => {
    render(<Checkbox id="no-label" data-testid="no-label-input" />);
    expect(screen.queryByLabelText(/no-label/i)).toBeNull();
    expect(screen.getByTestId('no-label-input')).toBeInTheDocument();
  });
});
