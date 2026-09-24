import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TimeSlider } from './time-slider';

describe('TimeSlider', () => {
  const mockEdges = [
    { id: 'e1', occurredAt: '2026-09-01T10:00:00Z', label: 'Call 1' },
    { id: 'e2', occurredAt: '2026-09-10T12:00:00Z', label: 'Transaction 1' },
    { id: 'e3', occurredAt: '2026-09-20T15:00:00Z', label: 'Call 2' }
  ];

  it('renders time slider with controls and IST timestamps', () => {
    render(
      <TimeSlider
        edges={mockEdges}
        minDate="2026-09-01T00:00:00Z"
        maxDate="2026-09-25T00:00:00Z"
      />
    );

    expect(screen.getByTestId('graph-time-slider')).toBeInTheDocument();
    expect(screen.getByTitle('Play timeline animation')).toBeInTheDocument();
    expect(screen.getByText(/edges/i)).toBeInTheDocument();
  });

  it('toggles play and pause state', () => {
    render(<TimeSlider edges={mockEdges} />);
    const playBtn = screen.getByTitle('Play timeline animation');
    fireEvent.click(playBtn);
    expect(screen.getByTitle('Pause timeline playback')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Pause timeline playback'));
    expect(screen.getByTitle('Play timeline animation')).toBeInTheDocument();
  });

  it('cycles playback speed on click', () => {
    render(<TimeSlider edges={mockEdges} />);
    const speedBtn = screen.getByTitle('Playback Speed');
    expect(speedBtn).toHaveTextContent('1x');
    fireEvent.click(speedBtn);
    expect(speedBtn).toHaveTextContent('2x');
  });

  it('filters edges by occurredAt within range', () => {
    const onFilteredEdgesChange = vi.fn();
    render(
      <TimeSlider
        edges={mockEdges}
        minDate="2026-09-01T00:00:00Z"
        maxDate="2026-09-25T00:00:00Z"
        selectedRange={[new Date('2026-09-05T00:00:00Z'), new Date('2026-09-15T00:00:00Z')]}
        onFilteredEdgesChange={onFilteredEdgesChange}
      />
    );

    // Only e2 falls between Sep 5 and Sep 15
    expect(onFilteredEdgesChange).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: 'e2' })])
    );
  });

  it('toggles cumulative mode', () => {
    render(<TimeSlider edges={mockEdges} />);
    const modeBtn = screen.getByTitle('Toggle cumulative accumulation vs window slice');
    expect(modeBtn).toHaveTextContent('Window');
    fireEvent.click(modeBtn);
    expect(modeBtn).toHaveTextContent('Cumulative');
  });
});
