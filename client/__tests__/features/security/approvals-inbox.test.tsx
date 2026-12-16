import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApprovalsInbox } from '@/features/security/components/approvals/approvals-inbox';
import { breakGlassReview, grant, requests } from './approvals-fixtures';

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), DELETE: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiClient: api, typedApiClient: api }));
vi.mock('@/lib/hooks/use-can', () => ({ useCan: () => true }));

const DECIDE = '/api/access-requests/{id}/items/{itemId}/decide';

const ok = (data: unknown) => ({ data: { success: true, message: 'ok', data }, response: { status: 200 } });
const refused = (status: number, message: string) => ({
  error: { success: false, message },
  response: { status },
});

type Overrides = Partial<Record<'inbox' | 'grants' | 'breakGlass', unknown>>;

function serve(overrides: Overrides = {}) {
  api.GET.mockImplementation(async (path: string) => {
    if (path === '/api/access-requests') return overrides.inbox ?? ok({ requests });
    if (path === '/api/access-requests/grants/mine') return overrides.grants ?? ok({ grants: [grant] });
    if (path === '/api/access/break-glass') {
      return overrides.breakGlass ?? ok({ reviews: [breakGlassReview] });
    }
    throw new Error(`unexpected GET ${path}`);
  });
}

describe('ApprovalsInbox Component', () => {
  const createTestQueryClient = () =>
    new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

  const renderInbox = () => {
    const queryClient = createTestQueryClient();
    return render(
      <QueryClientProvider client={queryClient}>
        <ApprovalsInbox />
      </QueryClientProvider>
    );
  };

  const renderLoaded = async () => {
    renderInbox();
    await screen.findByText('Insp. Vikram Sharma');
  };

  beforeEach(() => {
    vi.clearAllMocks();
    serve();
    api.POST.mockResolvedValue(ok(null));
    api.DELETE.mockResolvedValue(ok(null));
  });

  it('renders the approver quality panel and key performance metrics', () => {
    renderInbox();

    expect(screen.getByText('Approver Quality & Self-Review')).toBeInTheDocument();
    expect(screen.getByText('Tier 1 Vigilance')).toBeInTheDocument();
    expect(screen.getByText('Avg Latency:')).toBeInTheDocument();
    expect(screen.getByText('SLA Adherence:')).toBeInTheDocument();
  });

  it('shows a dash, not zero, for metrics the server does not provide', () => {
    renderInbox();

    expect(screen.getByText('Avg Latency:').nextElementSibling).toHaveTextContent('—');
    expect(screen.getByText('SLA Adherence:').nextElementSibling).toHaveTextContent('—');
  });

  it('asks the server for the inbox box', async () => {
    await renderLoaded();

    expect(api.GET).toHaveBeenCalledWith(
      '/api/access-requests',
      expect.objectContaining({ params: { query: { box: 'inbox' } } })
    );
  });

  it('renders pending requests with urgency indicators and SLA countdowns', async () => {
    await renderLoaded();

    // Urgent badges
    const urgentBadges = screen.getAllByText('URGENT');
    expect(urgentBadges.length).toBeGreaterThan(0);

    // Requester context
    expect(screen.getByText('Insp. Vikram Sharma')).toBeInTheDocument();
    expect(screen.getByText('FIR-2024-KA-0912')).toBeInTheDocument();
    expect(screen.getAllByText(/SLA/).length).toBeGreaterThan(0);

    // Two-approver chain indicators
    const chainLabels = screen.getAllByText(/Two-Approver Chain/i);
    expect(chainLabels.length).toBeGreaterThan(0);
  });

  it('makes no claim the server does not back', async () => {
    await renderLoaded();

    expect(screen.queryByText(/immutable chain/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/MFA/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Dual Sign-Off Mandatory/i)).not.toBeInTheDocument();
  });

  it('filters pending requests by urgency', async () => {
    await renderLoaded();

    const urgentFilterBtn = screen.getByRole('button', { name: /Urgent Only/i });
    fireEvent.click(urgentFilterBtn);

    // Only urgent requests should remain visible
    expect(screen.getByText('Insp. Vikram Sharma')).toBeInTheDocument();
    expect(screen.queryByText('Insp. Rajesh Nair')).not.toBeInTheDocument();

    const allFilterBtn = screen.getByRole('button', { name: /^All/i });
    fireEvent.click(allFilterBtn);
    expect(screen.getByText('Insp. Rajesh Nair')).toBeInTheDocument();
  });

  it('allows switching to Expiring Grants tab and displays grants with quota usage', async () => {
    await renderLoaded();

    const expiringTab = screen.getByRole('tab', { name: /Expiring Grants/i });
    fireEvent.click(expiringTab);

    await waitFor(() => {
      expect(screen.getByText('Active & Expiring Grants')).toBeInTheDocument();
      expect(screen.getByText('Insp. P. K. Menon')).toBeInTheDocument();
      expect(screen.getByText('Safehouse_Stairwell_CCTV_Angle2.mp4')).toBeInTheDocument();
      expect(screen.getByText('4 / 100')).toBeInTheDocument();
    });
  });

  it('revokes a grant on the server, then reports it and refetches', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('tab', { name: /Expiring Grants/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Revoke$/i }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText(/Investigation completed/i), {
      target: { value: 'Role change' },
    });
    serve({ grants: ok({ grants: [] }) });
    fireEvent.click(within(dialog).getByRole('button', { name: /Revoke|Confirm/i }));

    expect(await screen.findByText(/#NT-001 revoked\./i)).toBeInTheDocument();
    expect(api.DELETE).toHaveBeenCalledWith(
      '/api/access-requests/grants/{id}',
      expect.objectContaining({ params: { path: { id: 'grant-001' } }, body: { reason: 'Role change' } })
    );
    await waitFor(() => {
      expect(screen.queryByText('Insp. P. K. Menon')).not.toBeInTheDocument();
    });
  });

  it('shows the server message and no success when a revoke is refused', async () => {
    api.DELETE.mockResolvedValue(refused(409, 'Grant is already revoked'));
    await renderLoaded();
    fireEvent.click(screen.getByRole('tab', { name: /Expiring Grants/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Revoke$/i }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Revoke|Confirm/i }));

    expect(await screen.findByText(/Grant is already revoked/)).toBeInTheDocument();
    expect(screen.queryByText(/revoked\./i)).not.toBeInTheDocument();
  });

  it('allows switching to Break-Glass Emergency Reviews tab and displays emergency cases', async () => {
    await renderLoaded();

    const breakGlassTab = screen.getByRole('tab', { name: /Break-Glass Reviews/i });
    fireEvent.click(breakGlassTab);

    await waitFor(() => {
      expect(screen.getByText('Break-Glass Emergency Reviews')).toBeInTheDocument();
      expect(screen.getByText('Sub-Insp. Arjun Rao')).toBeInTheDocument();
      expect(screen.getByText('FIR-2024-KA-0901')).toBeInTheDocument();
    });
  });

  it('shows why break-glass records could not be loaded, and no rows', async () => {
    serve({ breakGlass: refused(403, 'Only supervisors review emergency access') });
    await renderLoaded();

    fireEvent.click(screen.getByRole('tab', { name: /Break-Glass Reviews/i }));

    expect(await screen.findByText(/Only supervisors review emergency access/)).toBeInTheDocument();
    expect(screen.queryByText('Sub-Insp. Arjun Rao')).not.toBeInTheDocument();
  });

  it('sends the verdict and reason for an unreviewed emergency access', async () => {
    api.POST.mockResolvedValue(ok(null));
    await renderLoaded();
    fireEvent.click(screen.getByRole('tab', { name: /Break-Glass Reviews/i }));

    const record = await screen.findByRole('button', { name: 'Record verdict' });
    expect(record).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Reason for the verdict'), { target: { value: 'Confirmed with duty officer' } });
    fireEvent.click(record);

    await waitFor(() =>
      expect(api.POST).toHaveBeenCalledWith(
        '/api/access/break-glass/{id}/review',
        expect.objectContaining({
          params: { path: { id: 'bg-001' } },
          body: { verdict: 'LEGITIMATE', reason: 'Confirmed with duty officer' },
        }),
      ),
    );
  });

  it('opens Inspect & Decide modal and displays per-item decision options', async () => {
    await renderLoaded();

    const inspectButtons = screen.getAllByRole('button', { name: /Inspect & Decide/i });
    fireEvent.click(inspectButtons[0]);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Requester & Case Context/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Requested Evidence Exhibits/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Supervisor Endorsement & Audit Comments/i)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: /^Approve$/ })).toHaveLength(2);
    expect(within(dialog).getAllByRole('button', { name: /^Deny$/ })).toHaveLength(2);
  });

  it('sends one decide call per item chosen in the dialog, with the comment as reason', async () => {
    await renderLoaded();
    fireEvent.click(screen.getAllByRole('button', { name: /Inspect & Decide/i })[0]);
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Deny$/ })[1]);
    fireEvent.change(within(dialog).getByPlaceholderText(/recorded reason/i), {
      target: { value: 'Sealed probe' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Commit Approval Decisions/i }));

    expect(await screen.findByText(/decision recorded/i)).toBeInTheDocument();
    expect(api.POST).toHaveBeenCalledTimes(1);
    expect(api.POST).toHaveBeenCalledWith(
      DECIDE,
      expect.objectContaining({
        params: { path: { id: 'req-urgent-001', itemId: 'item-002' } },
        body: { decision: 'DENIED', reason: 'Sealed probe' },
      })
    );
  });

  it('supports quick approve and quick VIEW-only actions with feedback notification', async () => {
    await renderLoaded();

    const quickViewButtons = screen.getAllByRole('button', { name: /VIEW-Only/i });
    fireEvent.click(quickViewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/decision recorded/i)).toBeInTheDocument();
    });

    // DOWNLOAD items are downgraded; VIEW items are approved as requested.
    expect(api.POST.mock.calls.map(([path, init]) => [path, init.params.path.itemId, init.body])).toEqual([
      [DECIDE, 'item-001', { decision: 'APPROVED_AS_VIEW' }],
      [DECIDE, 'item-002', { decision: 'APPROVED' }],
    ]);
    // The inbox is read again after the server accepts the decision.
    expect(api.GET.mock.calls.filter(([path]) => path === '/api/access-requests')).toHaveLength(2);
  });

  it('quick approve sends APPROVED for every open item', async () => {
    await renderLoaded();

    fireEvent.click(screen.getAllByRole('button', { name: /Quick Approve/i })[0]);

    await screen.findByText(/decision recorded/i);
    expect(api.POST.mock.calls.map(([, init]) => init.body)).toEqual([
      { decision: 'APPROVED' },
      { decision: 'APPROVED' },
    ]);
  });

  it('shows the server error and no success message when a decision is refused', async () => {
    api.POST.mockResolvedValue(refused(403, 'You are not an eligible approver for this request.'));
    await renderLoaded();

    fireEvent.click(screen.getAllByRole('button', { name: /Quick Approve/i })[0]);

    expect(await screen.findByRole('alert')).toHaveTextContent('You are not an eligible approver for this request.');
    expect(screen.queryByText(/decision recorded/i)).not.toBeInTheDocument();
    expect(api.POST).toHaveBeenCalledTimes(1);
  });

  it('keeps the dialog open with the server error when a commit fails', async () => {
    api.POST.mockResolvedValue(refused(409, 'Conflict: Unique constraint failed'));
    await renderLoaded();
    fireEvent.click(screen.getAllByRole('button', { name: /Inspect & Decide/i })[0]);
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getAllByRole('button', { name: /^Approve$/ })[0]);
    fireEvent.click(within(dialog).getByRole('button', { name: /Commit Approval Decisions/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Conflict: Unique constraint failed');
    expect(screen.queryByText(/decision recorded/i)).not.toBeInTheDocument();
  });

  it('shows an error state, not an empty inbox, when loading fails', async () => {
    serve({ inbox: refused(500, 'Internal server error') });
    renderInbox();

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error');
    expect(screen.queryByText(/No requests are waiting/i)).not.toBeInTheDocument();
  });

  it('shows a real empty state when nothing is waiting', async () => {
    serve({ inbox: ok({ requests: [] }) });
    renderInbox();

    expect(await screen.findByText(/No requests are waiting for your decision/i)).toBeInTheDocument();
  });
});
