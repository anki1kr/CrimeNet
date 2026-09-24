import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GraphFilters } from './graph-filters';

describe('GraphFilters', () => {
  it('renders filter sections properly', () => {
    render(<GraphFilters />);

    expect(screen.getByTestId('graph-filters-panel')).toBeInTheDocument();
    expect(screen.getByText(/Graph Filters/i)).toBeInTheDocument();
    expect(screen.getByText(/Min Confidence/i)).toBeInTheDocument();
    expect(screen.getByText(/Only Verified Sources/i)).toBeInTheDocument();
  });

  it('updates min confidence slider', () => {
    const onChange = vi.fn();
    render(<GraphFilters onChange={onChange} />);

    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '80' } });

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ minConfidence: 80 })
    );
  });

  it('toggles onlyVerified switch', () => {
    const onChange = vi.fn();
    render(<GraphFilters onChange={onChange} />);

    const verifiedToggle = screen.getByLabelText(/Only Verified Sources/i);
    fireEvent.click(verifiedToggle);

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ onlyVerified: true })
    );
  });

  it('filters by date range', () => {
    const onChange = vi.fn();
    render(<GraphFilters onChange={onChange} />);

    const inputs = screen.getAllByDisplayValue('');
    const dateInputs = inputs.filter((el) => (el as HTMLInputElement).type === 'date');
    expect(dateInputs.length).toBeGreaterThanOrEqual(2);

    fireEvent.change(dateInputs[0], { target: { value: '2026-09-01' } });

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        dateRange: expect.objectContaining({ start: '2026-09-01' })
      })
    );
  });

  it('resets all filters when clicking Reset', () => {
    const onChange = vi.fn();
    const onReset = vi.fn();
    render(
      <GraphFilters
        value={{ minConfidence: 90, onlyVerified: true }}
        onChange={onChange}
        onReset={onReset}
      />
    );

    const resetBtn = screen.getByRole('button', { name: /Reset/i });
    fireEvent.click(resetBtn);

    expect(onReset).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ minConfidence: 50, onlyVerified: false })
    );
  });
});
