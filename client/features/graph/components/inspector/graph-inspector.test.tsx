import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { GraphInspector } from './graph-inspector';
import type { GraphInspectorEntity } from '../../types';

/** A test fixture only: the application has no built-in entities. */
const ENTITY: GraphInspectorEntity = {
  id: 'fixture-1',
  type: 'Person',
  label: 'Fixture person',
  status: 'IDENTIFIED',
  identifiers: [{ key: 'secret', label: 'Secret field', value: 'fixture-secret', isSensitive: true }],
  timelineEvents: [{ id: 'evt', title: 'Fixture event', type: 'CALL_RECORD', occurredAt: '2026-01-02T03:04:05Z' }],
  provenance: [{ id: 'prov', sourceType: 'CDR', fileName: 'fixture.csv', sha256Hash: 'a'.repeat(64) }],
};

describe('GraphInspector', () => {
  beforeEach(() => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn() } });
  });
  afterEach(cleanup);

  it('shows nothing but the empty state when no entity is given', () => {
    render(<GraphInspector />);
    expect(screen.getByText('No Graph Entity Selected')).toBeInTheDocument();
    expect(screen.queryByTestId('graph-inspector-panel')).not.toBeInTheDocument();
  });

  it('invents no status, score, cluster or records for fields that are absent', () => {
    render(
      <GraphInspector
        entity={{ id: 'x', type: 'Person', label: 'Bare', identifiers: [], timelineEvents: [], provenance: [] }}
      />,
    );
    const panel = screen.getByTestId('graph-inspector-panel');
    expect(panel).not.toHaveTextContent(/IDENTIFIED|#1|%|\(0\)/);
    fireEvent.click(screen.getByRole('button', { name: /Timeline/i }));
    expect(screen.getByText(/timeline is not available/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Provenance/i }));
    expect(screen.getByText(/Source records are not available/i)).toBeInTheDocument();
  });

  it('switches between the tabs using the given records', () => {
    render(<GraphInspector entity={ENTITY} />);
    fireEvent.click(screen.getByRole('button', { name: /Timeline/i }));
    expect(screen.getByText('Fixture event')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Provenance/i }));
    expect(screen.getByText('fixture.csv')).toBeInTheDocument();
    expect(screen.queryByText(/Anchored on Ledger/i)).not.toBeInTheDocument();
  });

  it('offers actions only when something handles them', () => {
    const { rerender } = render(<GraphInspector entity={ENTITY} />);
    expect(screen.queryByText('Expand Neighbors')).not.toBeInTheDocument();
    const onAction = vi.fn();
    rerender(<GraphInspector entity={ENTITY} onAction={onAction} />);
    fireEvent.click(screen.getByText('Expand Neighbors'));
    expect(onAction).toHaveBeenCalledWith('expand_neighbors', ENTITY);
  });

  it('masks and unmasks sensitive identifiers', () => {
    render(<GraphInspector entity={ENTITY} />);
    expect(screen.queryByText('fixture-secret')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTitle(/Reveal field/i));
    expect(screen.getByText('fixture-secret')).toBeInTheDocument();
  });

  it('renders edge inspector mode when edge is passed', () => {
    render(
      <GraphInspector
        entity={null}
        edge={{
          id: 'edge-test-1',
          label: 'Transaction',
          type: 'TRANSACTION',
          source: 'p1',
          sourceLabel: 'Person 1',
          target: 'p2',
          targetLabel: 'Person 2',
          occurredAt: '2026-09-05T14:12:00Z',
          confidenceScore: 0.95,
          reliability: 'CORROBORATED',
        }}
      />,
    );
    expect(screen.getByTestId('graph-inspector-edge')).toBeInTheDocument();
    expect(screen.getByText('Person 1')).toBeInTheDocument();
    expect(screen.getByText('95%')).toBeInTheDocument();
  });
});
