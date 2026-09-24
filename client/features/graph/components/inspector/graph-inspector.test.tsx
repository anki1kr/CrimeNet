import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { GraphInspector } from './graph-inspector';
import { MOCK_ENTITY_PERSON } from '../../inspector-mock-data';

describe('GraphInspector', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn() }
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders entity card with status, labels, and identifiers', () => {
    render(<GraphInspector entity={MOCK_ENTITY_PERSON} />);

    expect(screen.getByTestId('graph-inspector-panel')).toBeInTheDocument();
    expect(screen.getByText('Rajesh Kumar @ Goldy')).toBeInTheDocument();
    expect(screen.getByText('IDENTIFIED')).toBeInTheDocument();
    expect(screen.getByText(/Aliases \/ Monikers/i)).toBeInTheDocument();
  });

  it('switches between Identifiers, Timeline, and Provenance tabs', () => {
    render(<GraphInspector entity={MOCK_ENTITY_PERSON} />);

    // Switch to Timeline tab
    const timelineTab = screen.getByRole('button', { name: /Timeline/i });
    fireEvent.click(timelineTab);
    expect(screen.getByText(/Named in Case FIR-142\/2026/i)).toBeInTheDocument();

    // Switch to Provenance tab
    const provenanceTab = screen.getByRole('button', { name: /Provenance/i });
    fireEvent.click(provenanceTab);
    expect(screen.getByText(/FIR_142_2026_Cyber_Crime_PS.pdf/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Anchored on Ledger/i).length).toBeGreaterThan(0);
  });

  it('triggers action callback when clicking action buttons', () => {
    const onAction = vi.fn();
    render(<GraphInspector entity={MOCK_ENTITY_PERSON} onAction={onAction} />);

    const expandBtn = screen.getByTitle(/Expand 1-hop connected neighbors/i);
    fireEvent.click(expandBtn);
    expect(onAction).toHaveBeenCalledWith('expand_neighbors', MOCK_ENTITY_PERSON);

    const dossierBtn = screen.getByTitle(/Add entity to case investigation dossier/i);
    fireEvent.click(dossierBtn);
    expect(onAction).toHaveBeenCalledWith('add_to_dossier', MOCK_ENTITY_PERSON);
  });

  it('masks and unmasks sensitive identifiers', () => {
    render(<GraphInspector entity={MOCK_ENTITY_PERSON} />);

    const eyeBtns = screen.getAllByTitle(/Reveal field/i);
    expect(eyeBtns.length).toBeGreaterThan(0);

    // Initial state: masked with dots
    expect(screen.getAllByText('••••••••••••').length).toBeGreaterThan(0);

    // Click reveal
    fireEvent.click(eyeBtns[0]);
    expect(screen.getByTitle(/Mask field/i)).toBeInTheDocument();
  });

  it('renders edge inspector mode when edge is passed', () => {
    const mockEdge = {
      id: 'edge-test-1',
      type: 'TRANSACTION' as const,
      source: 'p1',
      sourceLabel: 'Person 1',
      target: 'p2',
      targetLabel: 'Person 2',
      occurredAt: '2026-09-05T14:12:00Z',
      confidenceScore: 0.95,
      reliability: 'CORROBORATED' as const
    };

    render(<GraphInspector edge={mockEdge} entity={null} />);

    expect(screen.getByTestId('graph-inspector-edge')).toBeInTheDocument();
    expect(screen.getByText('TRANSACTION')).toBeInTheDocument();
    expect(screen.getByText('Person 1')).toBeInTheDocument();
    expect(screen.getByText('Person 2')).toBeInTheDocument();
    expect(screen.getByText('95%')).toBeInTheDocument();
  });
});
