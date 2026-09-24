import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApprovalsInbox } from '@/features/security/components/approvals/approvals-inbox';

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

  it('renders the approver quality panel and key performance metrics', () => {
    renderInbox();

    expect(screen.getByText('Approver Quality & Self-Review')).toBeInTheDocument();
    expect(screen.getByText('Tier 1 Vigilance')).toBeInTheDocument();
    expect(screen.getByText('Avg Latency:')).toBeInTheDocument();
    expect(screen.getByText('SLA Adherence:')).toBeInTheDocument();
  });

  it('renders pending requests with urgency indicators and SLA countdowns', () => {
    renderInbox();

    // Urgent badges
    const urgentBadges = screen.getAllByText('URGENT');
    expect(urgentBadges.length).toBeGreaterThan(0);

    // Requester context
    expect(screen.getByText('Insp. Vikram Sharma')).toBeInTheDocument();
    expect(screen.getByText('FIR-2024-KA-0912')).toBeInTheDocument();

    // Two-approver chain indicators
    const chainLabels = screen.getAllByText(/Two-Approver Chain/i);
    expect(chainLabels.length).toBeGreaterThan(0);
  });

  it('filters pending requests by urgency', () => {
    renderInbox();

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
    renderInbox();

    const expiringTab = screen.getByRole('tab', { name: /Expiring Grants/i });
    fireEvent.click(expiringTab);

    await waitFor(() => {
      expect(screen.getByText('Active & Expiring Grants')).toBeInTheDocument();
      expect(screen.getByText('Insp. P. K. Menon')).toBeInTheDocument();
      expect(screen.getByText('Safehouse_Stairwell_CCTV_Angle2.mp4')).toBeInTheDocument();
    });
  });

  it('allows switching to Break-Glass Emergency Reviews tab and displays emergency cases', async () => {
    renderInbox();

    const breakGlassTab = screen.getByRole('tab', { name: /Break-Glass Reviews/i });
    fireEvent.click(breakGlassTab);

    await waitFor(() => {
      expect(screen.getByText('Break-Glass Emergency Reviews')).toBeInTheDocument();
      expect(screen.getByText('Sub-Insp. Arjun Rao')).toBeInTheDocument();
      expect(screen.getByText('FIR-2024-KA-0901')).toBeInTheDocument();
    });
  });

  it('opens Inspect & Decide modal and displays per-item decision options', async () => {
    renderInbox();

    const inspectButtons = screen.getAllByRole('button', { name: /Inspect & Decide/i });
    fireEvent.click(inspectButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Requester & Case Context/i)).toBeInTheDocument();
      expect(screen.getByText(/Requested Evidence Exhibits/i)).toBeInTheDocument();
      expect(screen.getByText(/Supervisor Endorsement & Audit Comments/i)).toBeInTheDocument();
    });
  });

  it('supports quick approve and quick VIEW-only actions with feedback notification', async () => {
    renderInbox();

    const quickViewButtons = screen.getAllByRole('button', { name: /VIEW-Only/i });
    fireEvent.click(quickViewButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/decision recorded with cryptographic MFA signature/i)).toBeInTheDocument();
    });
  });
});
