import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CdrWorkspace } from '@/features/cdr/components/cdr-workspace';

const { GET, POST } = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiClient: { GET, POST } }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const ok = (data: unknown) => ({ data: { success: true, data }, response: { status: 200 } });
const cases = ok({ total: 1, data: [{ id: 'c1', firNumber: '12', firYear: 2026 }] });

function answer(numbers: unknown) {
  GET.mockImplementation(async (path: string) => (path === '/api/cases' ? cases : numbers));
}

const show = () => render(<QueryClientProvider client={new QueryClient()}><CdrWorkspace /></QueryClientProvider>);
const choose = async (label: string, value: string) => {
  const select = await screen.findByRole('combobox', { name: label });
  await screen.findByRole('option', { name: new RegExp(value === 'c1' ? '12' : '\\+9100') });
  fireEvent.change(select, { target: { value } });
};

beforeEach(() => {
  GET.mockReset();
  POST.mockReset();
});
afterEach(cleanup);

describe('CDR analysis', () => {
  it('shows nothing about calls until a case is chosen', async () => {
    answer(ok({ rows: [], truncated: false }));
    show();
    await screen.findByRole('option', { name: /12/ });
    expect(document.body).not.toHaveTextContent(/\+91|APPROVED/);
    expect(POST).not.toHaveBeenCalled();
  });

  it('says so when the case has no call records', async () => {
    answer(ok({ rows: [], truncated: false }));
    show();
    await choose('Case', 'c1');
    expect(await screen.findByText(/no call records yet/)).toBeInTheDocument();
  });

  it('shows the contacts the server returned for the chosen number', async () => {
    answer(ok({ rows: [{ number: '+910000000001', callCount: 3 }], truncated: false }));
    POST.mockResolvedValue(ok({
      truncated: false,
      rows: [{ counterparty: '+910000000002', callCount: 3, totalDurationS: 90, nightCallRatio: 0.5,
        firstCall: '2026-12-01T03:45:00Z', lastCall: '2026-12-01T04:35:00Z' }],
    }));
    show();
    await choose('Case', 'c1');
    await choose('Choose a number', '+910000000001');
    expect(await screen.findByRole('cell', { name: '+910000000002' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '50%' })).toBeInTheDocument();
    expect(POST).toHaveBeenCalledWith('/api/cases/{caseId}/cdr/top-contacts',
      expect.objectContaining({ params: { path: { caseId: 'c1' } }, body: { target: '+910000000001' } }));
  });

  it('shows a refusal as a refusal, not as an empty result', async () => {
    answer({ error: { message: 'You are not assigned to this case.' }, response: { status: 403 } });
    show();
    await choose('Case', 'c1');
    expect(await screen.findByRole('alert')).toHaveTextContent('You are not assigned to this case.');
  });
});
