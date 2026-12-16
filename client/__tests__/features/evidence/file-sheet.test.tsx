import React from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceTab } from '@/features/cases/components/tabs/evidence-tab';

const { GET, POST } = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiClient: { GET, POST } }));

const row = {
  id: 'ev1',
  originalFileName: 'fir.pdf',
  detectedMimeType: 'application/pdf',
  processingStatus: 'COMPLETED',
  uploadedAt: '2026-12-16T04:00:00Z',
};
const ok = (data: unknown) => ({ data: { success: true, data }, response: { status: 200 } });

beforeEach(() => {
  GET.mockReset();
  POST.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:page');
  URL.revokeObjectURL = vi.fn();
  GET.mockImplementation(async (path: string) => {
    if (path === '/api/me/permissions') return ok([{ resource: 'evidence', action: 'verify' }]);
    if (path === '/api/evidence/cases/{caseId}') return ok({ items: [row] });
    if (path === '/api/evidence/{id}') {
      return ok({
        evidence: { ...row, sha256Hash: 'abc123', sizeBytes: '900' },
        entities: [
          { id: 'e1', label: 'accused', text: 'Ramesh Kumar' },
          { id: 'e2', label: 'accused', text: 'Ramesh Kumar' },
          { id: 'e3', label: 'mobile', text: '9800000001' },
        ],
      });
    }
    if (path === '/api/evidence/{id}/timeline') {
      return ok({ timeline: [{ id: 's1', stage: 'EMBED_INDEX', status: 'SKIPPED', error: 'No provider is set.' }] });
    }
    if (path === '/api/evidence/{id}/viewer-session') return ok({ tokenId: 'tok1' });
    return { data: new Blob(['png']), response: { status: 200 } };
  });
});
afterEach(cleanup);

async function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EvidenceTab caseId="case-1" />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Open fir.pdf' }));
  await screen.findByText('Ramesh Kumar');
}

describe('Evidence file panel', () => {
  it('shows what was read once each, and why a step did not run', async () => {
    await open();
    expect(screen.getAllByText('Ramesh Kumar')).toHaveLength(1);
    expect(screen.getByText('9800000001')).toBeInTheDocument();
    expect(await screen.findByText('Added to meaning search: Not done')).toBeInTheDocument();
    expect(screen.getByText('No provider is set.')).toBeInTheDocument();
  });

  it('asks for a fresh token and shows the page as a picture', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'View file' }));
    expect(await screen.findByRole('img', { name: 'Page 1 of fir.pdf' })).toHaveAttribute('src', 'blob:page');
    expect(GET).toHaveBeenCalledWith(
      '/api/evidence/{id}/tile/{page}',
      expect.objectContaining({ params: { path: { id: 'ev1', page: '1' }, query: { token: 'tok1' } } }),
    );
  });

  it('says plainly when the stored file no longer matches', async () => {
    POST.mockResolvedValue(ok({ verified: false, stored: 'MISMATCH', ledger: 'MATCH' }));
    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Check integrity' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Stored file: DOES NOT MATCH'));
  });
});
