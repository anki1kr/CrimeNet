import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceTab } from '@/features/cases/components/tabs/evidence-tab';
import { apiClient } from '@/lib/api/client';

vi.mock('@/lib/api/client', () => ({ apiClient: { GET: vi.fn(), POST: vi.fn() } }));

const get = vi.mocked(apiClient.GET) as unknown as ReturnType<typeof vi.fn>;
const post = vi.mocked(apiClient.POST) as unknown as ReturnType<typeof vi.fn>;

const row = {
  id: 'ev1',
  originalFileName: 'seizure-memo.pdf',
  detectedMimeType: 'application/pdf',
  processingStatus: 'COMPLETED',
  uploadedAt: '2026-12-16T04:00:00Z',
};

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EvidenceTab caseId="case-1" />
    </QueryClientProvider>,
  );
}

function choose(file: File) {
  fireEvent.click(screen.getByRole('button', { name: /Upload evidence/i }));
  fireEvent.change(screen.getByLabelText('Evidence files'), { target: { files: [file] } });
}

describe('EvidenceTab', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue({ data: { data: { items: [row] } } });
  });

  it('lists the files the server returns', async () => {
    renderTab();
    expect(await screen.findByText('seizure-memo.pdf')).toBeInTheDocument();
  });

  it('does not show an empty vault when the list cannot be read', async () => {
    get.mockResolvedValue({ error: { message: 'down' } });
    renderTab();
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    expect(screen.queryByText('This case has no evidence yet.')).not.toBeInTheDocument();
  });

  it('sends the chosen file to the case and reports the server answer', async () => {
    post.mockResolvedValue({ data: { data: { results: [{ fileName: 'a.csv', evidenceFileId: 'ev2', status: 'QUEUED' }] } } });
    renderTab();
    choose(new File(['a,b'], 'a.csv', { type: 'text/csv' }));
    expect(await screen.findByText('Received. Status: queued')).toBeInTheDocument();
    const [path, options] = post.mock.calls[0]!;
    expect(path).toBe('/api/evidence/cases/{caseId}');
    expect((options as { params: { path: { caseId: string } } }).params.path.caseId).toBe('case-1');
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
  });

  it('shows why a file was refused', async () => {
    post.mockResolvedValue({ error: { message: 'Upload failed: Duplicate file' } });
    renderTab();
    choose(new File(['x'], 'b.pdf', { type: 'application/pdf' }));
    expect(await screen.findByText('Upload failed: Duplicate file')).toBeInTheDocument();
    expect(screen.queryByText(/Received/)).not.toBeInTheDocument();
  });
});
