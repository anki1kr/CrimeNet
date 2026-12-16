import React from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceTab } from '@/features/cases/components/tabs/evidence-tab';

const { GET, POST } = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiClient: { GET, POST } }));

const table = {
  id: 'ev1',
  originalFileName: 'calls.csv',
  detectedMimeType: 'text/csv',
  processingStatus: 'NEEDS_REVIEW',
  sourceType: 'CDR',
  importSummary: null,
  uploadedAt: '2026-12-16T04:00:00Z',
};
const ok = (data: unknown) => ({ data: { success: true, data }, response: { status: 200 } });
const preview = ok({
  fileType: 'CDR',
  profileMatch: { needsMapping: false, suggestedMapping: { aParty: 'aparty' }, detectedHeaders: ['aparty', 'bparty'] },
  stats: {
    totalRows: 2,
    validRows: 2,
    errorRows: 0,
    errors: [],
    previewRows: [{ aParty: '+919800000001', bParty: '+919800000002', occurredAtUtc: '2026-04-15T03:45:00Z', callType: 'VOICE_MO', durationSeconds: 60 }],
  },
});

function server(files: unknown[], permissions: unknown[] = [{ resource: 'evidence', action: 'upload' }]) {
  GET.mockImplementation(async (path: string) =>
    path === '/api/me/permissions' ? ok(permissions) : ok({ items: files }),
  );
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EvidenceTab caseId="case-1" />
    </QueryClientProvider>,
  );

async function open() {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Import records from calls.csv' }));
  fireEvent.click(screen.getByRole('button', { name: 'Check columns' }));
  await screen.findByText(/Checked the first 2 rows: 2 can be read/);
}

beforeEach(() => {
  GET.mockReset();
  POST.mockReset();
});
afterEach(cleanup);

describe('Importing a table', () => {
  it('previews the rows, then imports with the columns that were shown', async () => {
    server([table]);
    POST.mockImplementation(async (path: string) =>
      path.endsWith('preview') ? preview : ok({ inserted: 2, skipped: 0, errorRows: [] }),
    );
    await open();
    expect(screen.getByText('+919800000001')).toBeInTheDocument();
    expect(screen.getByText(/9:15/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByText(/Imported 2 rows/)).toBeInTheDocument();
    expect(POST).toHaveBeenLastCalledWith(
      '/api/evidence/{id}/import/commit',
      expect.objectContaining({ body: { sourceType: 'CDR', mapping: { aParty: 'aparty' } } }),
    );
  });

  it('asks for a new check after a column is changed', async () => {
    server([table]);
    POST.mockResolvedValue(preview);
    await open();
    fireEvent.change(screen.getByLabelText('Called number'), { target: { value: 'bparty' } });
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled());
    expect(POST).toHaveBeenLastCalledWith(
      '/api/evidence/{id}/import/preview',
      expect.objectContaining({ body: { sourceType: 'CDR', mapping: { aParty: 'aparty', bParty: 'bparty' } } }),
    );
  });

  it('shows the reason when the server refuses the import', async () => {
    server([table]);
    POST.mockImplementation(async (path: string) =>
      path.endsWith('preview') ? preview : { error: { message: 'No rows could be imported.' }, response: { status: 422 } },
    );
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No rows could be imported.');
  });

  it('offers nothing to an officer who may not add evidence', async () => {
    server([table], []);
    show();
    expect(await screen.findByText('calls.csv')).toBeInTheDocument();
    expect(screen.queryByText('Waiting to be imported')).not.toBeInTheDocument();
  });
});
