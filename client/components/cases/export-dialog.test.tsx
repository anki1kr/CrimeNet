import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import { ExportDialog } from './export-dialog';

async function exportWith(result: unknown) {
  vi.spyOn(apiClient, 'POST').mockResolvedValue(result as never);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <ExportDialog caseId="case-1" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: /Export case/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Export' }));
}

describe('ExportDialog', () => {
  it('gives the download and says whether the ledger holds the fingerprint', async () => {
    await exportWith({ data: { data: { id: 'exp-1', status: 'COMPLETED', ledgerAnchorId: null } } });
    const link = await screen.findByRole('link', { name: 'Download package' });
    expect(link).toHaveAttribute('href', '/api/cases/case-1/export/exp-1/download');
    expect(screen.getByText(/not recorded there/)).toBeInTheDocument();
  });

  it('shows the reason the server gave and no download', async () => {
    await exportWith({ error: { message: 'Export stopped: fir.pdf could not be read from storage.' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('fir.pdf could not be read');
    expect(screen.queryByRole('link')).toBeNull();
  });
});
