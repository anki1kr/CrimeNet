import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountList, InvitationList } from '@/features/admin/components/account-lists';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiClient: api, typedApiClient: api }));
vi.mock('@/features/auth/lib/auth-client', () => ({ useSession: () => ({ data: { user: { id: 'me' } } }) }));

const account = (id: string, name: string) => ({
  id, name, email: `${id}@example.test`, role: 'INSPECTOR', stationName: 'North station',
  suspended: false, twoStepOn: false, openSessions: 1,
});
const invitation = (id: string, status: string) => ({
  id, email: `${id}@example.test`, role: 'ANALYST', policeStationId: null, status, expiresAt: '2099-01-01T00:00:00Z',
});
const ok = (data: unknown) => ({ data: { data }, response: { status: 200 } });

const show = (node: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{node}</QueryClientProvider>);

beforeEach(() => api.GET.mockReset());

describe('Users screen', () => {
  it('lists the accounts and offers no action on your own', async () => {
    api.GET.mockResolvedValue(ok({ data: [account('me', 'Admin Person'), account('u2', 'Other Person')], total: 2 }));
    show(<AccountList />);
    expect(await screen.findByText('Other Person')).toBeInTheDocument();
    expect(screen.getByText('This is you')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Suspend' })).toHaveLength(1);
  });

  it('says the list failed instead of saying there is nobody', async () => {
    api.GET.mockResolvedValue({ error: { message: 'Forbidden' }, response: { status: 403 } });
    show(<AccountList />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
  });

  it('calls an invitation waiting only while it is unused', async () => {
    api.GET.mockResolvedValue(ok([invitation('waiting', 'PENDING'), invitation('used', 'ACTIVE'), invitation('withdrawn', 'REVOKED')]));
    show(<InvitationList />);
    expect(await screen.findByText('waiting@example.test')).toBeInTheDocument();
    expect(screen.queryByText('used@example.test')).not.toBeInTheDocument();
    expect(screen.queryByText('withdrawn@example.test')).not.toBeInTheDocument();
  });
});
