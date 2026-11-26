import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Card from './Card';

describe('Card', () => {
  it('renders children', () => {
    render(<Card><p>Content</p></Card>);
    expect(screen.getByText(/Content/i)).toBeInTheDocument();
  });

  it('applies card base styles', () => {
    render(<Card>Card content</Card>);
    const card = screen.getByText(/Card content/i).closest('section');
    expect(card).toHaveClass('vk-card');
    expect(card).toHaveClass('p-6');
  });

  it('applies custom padding', () => {
    render(<Card padding="p-4">Padded</Card>);
    const card = screen.getByText(/Padded/i).closest('section');
    expect(card).toHaveClass('p-4');
  });

  it('applies custom className', () => {
    render(<Card className="custom-card">Custom</Card>);
    expect(screen.getByText(/Custom/i).closest('section')).toHaveClass('custom-card');
  });
});
