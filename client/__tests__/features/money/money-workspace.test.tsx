import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MoneyWorkspace } from '@/features/money/components/money-workspace';

const { GET, POST } = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiClient: { GET, POST } }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const ok = (data: unknown) => ({ data: { success: true, data }, response: { status: 200 } });
const cases = ok({ total: 1, data: [{ id: 'c1', firNumber: '12', firYear: 2026 }] });
const map = ok({
  nodes: [
    { id: 'a1', type: 'ACCOUNT', label: '111122223333', isCashOutPoint: false },
    { id: 'a2', type: 'ACCOUNT', label: '444455556666' },
  ],
  edges: [{ source: 'a1', target: 'a2', type: 'TRANSACTED' }],
});

const show = () => render(<QueryClientProvider client={new QueryClient()}><MoneyWorkspace /></QueryClientProvider>);

async function openAccount() {
  show();
  await screen.findByRole('option', { name: /12/ });
  fireEvent.change(screen.getByRole('combobox', { name: 'Case' }), { target: { value: 'c1' } });
  fireEvent.click(await screen.findByRole('button', { name: '111122223333' }));
}

beforeEach(() => {
  GET.mockReset();
  POST.mockReset();
  GET.mockImplementation(async (path: string) => (path === '/api/cases' ? cases : map));
});
afterEach(cleanup);

describe('Money trail', () => {
  it('shows the score, the rules and the transfers the server returned', async () => {
    POST.mockImplementation(async (path: string) =>
      path.endsWith('mule-score')
        ? ok({ score: 35, riskBand: 'MEDIUM', firedRules: [{ rule: 'NIGHT_ACTIVITY', value: 0.8, threshold: 0.5, weight: 35 }] })
        : ok([{ destinationAccountId: 'a2', totalAmount: 5000,
            hops: [{ depth: 1, transactionId: 't1', fromAccountId: 'a1', toAccountId: 'a2', amount: 5000, occurredAt: '2026-04-15T00:00:00Z' }] }]));
    await openAccount();
    expect(await screen.findByText(/Score 35 of 100 \(medium risk\)/)).toBeInTheDocument();
    expect(screen.getByText(/Night activity: 0.8 \(limit 0.5\)/)).toBeInTheDocument();
    expect(await screen.findByText(/111122223333 → 444455556666: ₹5,000/)).toBeInTheDocument();
  });

  it('draws each handle joined to its account, and the money between accounts', async () => {
    GET.mockImplementation(async (path: string) =>
      path === '/api/cases'
        ? cases
        : ok({
            nodes: [
              { id: 'a1', type: 'ACCOUNT', label: '111122223333' },
              { id: 'a2', type: 'ACCOUNT', label: '444455556666' },
              { id: 'v1', type: 'VPA', label: 'sample@bank' },
            ],
            edges: [
              { source: 'a1', target: 'v1', type: 'HAS_VPA' },
              { source: 'a1', target: 'a2', type: 'TRANSACTED', amount: 5000, count: 1 },
            ],
          }),
    );
    POST.mockImplementation(async (path: string) =>
      path.endsWith('mule-score') ? ok({ score: 0, riskBand: 'LOW', firedRules: [] }) : ok([]),
    );
    show();
    await screen.findByRole('option', { name: /12/ });
    fireEvent.change(screen.getByRole('combobox', { name: 'Case' }), { target: { value: 'c1' } });
    const drawing = await screen.findByRole('group', { name: 'UPI handles and the accounts they are linked to' });
    expect(drawing).toHaveTextContent('Account 111122223333 has the handle sample@bank');
    expect(drawing).toHaveTextContent('111122223333 paid 444455556666 ₹5,000');
    fireEvent.click(screen.getByRole('button', { name: 'Follow account 111122223333' }));
    expect(await screen.findByText('UPI handles: sample@bank')).toBeInTheDocument();
  });

  it('says so when no handle is recorded', async () => {
    show();
    await screen.findByRole('option', { name: /12/ });
    fireEvent.change(screen.getByRole('combobox', { name: 'Case' }), { target: { value: 'c1' } });
    expect(await screen.findByText('No UPI handle is recorded for the accounts in this case.')).toBeInTheDocument();
  });

  it('shows why a watch list was refused', async () => {
    POST.mockImplementation(async (path: string) => {
      if (path.endsWith('watch-list')) return { error: { message: 'No active warrant for this case.' }, response: { status: 403 } };
      return path.endsWith('mule-score') ? ok({ score: 0, riskBand: 'LOW', firedRules: [] }) : ok([]);
    });
    await openAccount();
    fireEvent.click(await screen.findByRole('button', { name: 'Export watch list' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No active warrant for this case.');
  });
});
