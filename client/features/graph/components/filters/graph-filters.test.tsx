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

  it('offers no filter that the link data cannot answer, and no built-in counts', () => {
    render(<GraphFilters />);
    const panel = screen.getByTestId('graph-filters-panel');
    expect(panel).not.toHaveTextContent(/Date Range|Evidence Sources|Ownership|Family|Co-Occurrence/);
    expect(panel).not.toHaveTextContent(/42|28|19/);
  });

  it('shows only the counts it is given', () => {
    render(<GraphFilters edgeCounts={{ CALL_RECORD: 3 }} />);
    expect(screen.getByText('3')).toBeInTheDocument();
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
      expect.objectContaining({ minConfidence: 0, onlyVerified: false })
    );
  });
});
