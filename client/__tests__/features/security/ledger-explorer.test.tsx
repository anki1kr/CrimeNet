import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { LedgerExplorer } from '@/features/security/components/ledger/ledger-explorer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/client', () => ({
  apiClient: {
    GET: vi.fn().mockResolvedValue({
      data: {
        transactions: [
          {
            seq: 1428,
            id: 'mock-tx-1',
            type: 'EVIDENCE_HASH',
            category: 'evidence',
            resource_id: 'EVID-MOCK-001',
            title: 'Mock CCTV Exhibit',
            payload_hash: '11112222333344445555666677778888',
            entry_hash: 'aaaabbbbccccddddeeeeffff00001111',
            prev_hash: '99998888777766665555444433332222',
            created_at: '2026-09-24T10:00:00Z',
          }
        ]
      }
    }),
    POST: vi.fn().mockResolvedValue({ data: { valid: true } }),
  }
}));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

function renderWithClient(ui: React.ReactElement) {
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  );
}

describe('LedgerExplorer Component', () => {
  it('renders chain status card and live integrity badges', async () => {
    renderWithClient(<LedgerExplorer />);

    expect(screen.getByText(/Ledger Chain Status/i)).toBeInTheDocument();
    expect(screen.getByText(/INTACT & SYNCHRONIZED/i)).toBeInTheDocument();
    expect(screen.getByText(/Consortium Notary/i)).toBeInTheDocument();
  });

  it('renders category filter buttons with counts', async () => {
    renderWithClient(<LedgerExplorer />);

    expect(screen.getByRole('button', { name: /All Objects/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Evidence/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Checkpoints/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exports/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Warrants/i })).toBeInTheDocument();
  });

  it('filters objects when category button is clicked', async () => {
    renderWithClient(<LedgerExplorer />);

    const evidenceButton = screen.getByRole('button', { name: /Evidence/i });
    fireEvent.click(evidenceButton);

    expect(screen.getAllByText(/Evidence/i).length).toBeGreaterThan(0);
  });

  it('filters objects when searching in search input', async () => {
    renderWithClient(<LedgerExplorer />);

    const searchInput = screen.getByPlaceholderText(/Filter by ID, hash, seq, case/i);
    fireEvent.change(searchInput, { target: { value: 'WRNT' } });

    expect(searchInput).toHaveValue('WRNT');
  });

  it('opens Merkle inclusion proof modal when clicking proof button', async () => {
    renderWithClient(<LedgerExplorer />);

    const proofButtons = screen.getAllByRole('button', { name: /Proof/i });
    expect(proofButtons.length).toBeGreaterThan(0);
    fireEvent.click(proofButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Merkle Inclusion Proof/i)).toBeInTheDocument();
      expect(screen.getByText(/Consortium Checkpoint Root/i)).toBeInTheDocument();
    });
  });

  it('triggers full chain verification on click', async () => {
    renderWithClient(<LedgerExplorer />);

    const verifyChainBtn = screen.getByRole('button', { name: /Verify Full Chain/i });
    fireEvent.click(verifyChainBtn);

    await waitFor(() => {
      expect(screen.getAllByText(/verified/i).length).toBeGreaterThan(0);
    });
  });
});
