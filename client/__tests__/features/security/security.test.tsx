import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import SecurityAndAuditCenter from '@/app/(protected)/admin/audit-log/page';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock dependencies
vi.mock('lucide-react', () => ({
  Shield: () => <div data-testid="shield-icon" />,
  ShieldAlert: () => <div data-testid="shield-alert-icon" />,
  Search: () => <div data-testid="search-icon" />,
  UserX: () => <div data-testid="user-x-icon" />,
  ClipboardCheck: () => <div data-testid="clipboard-check-icon" />,
  CheckCircle: () => <div data-testid="check-circle-icon" />,
  RefreshCw: () => <div data-testid="refresh-cw-icon" />,
  Eye: () => <div data-testid="eye-icon" />,
  EyeOff: () => <div data-testid="eye-off-icon" />,
  ShieldCheck: () => <div data-testid="shield-check-icon" />,
}));

vi.mock('@/features/security/components/overview/chain-integrity-card', () => ({
  ChainIntegrityCard: () => <div data-testid="chain-integrity-card">Integrity Verified</div>
}));

vi.mock('@/features/security/components/overview/security-stats', () => ({
  SecurityStats: () => <div data-testid="security-stats">Security Stats</div>
}));

vi.mock('@/features/security/components/explorer/audit-explorer', () => ({
  AuditExplorer: () => <div data-testid="audit-explorer">Audit Explorer</div>
}));

vi.mock('@/features/security/components/activities/activity-views', () => ({
  ActivityViews: () => <div data-testid="activity-views">Activity Views</div>
}));

vi.mock('@/features/security/components/alerts/insider-inbox', () => ({
  InsiderInbox: () => <div data-testid="insider-inbox">Insider Inbox</div>
}));

vi.mock('@/features/security/components/approvals/approvals-inbox', () => ({
  ApprovalsInbox: () => <div data-testid="approvals-inbox">Approvals Inbox</div>
}));

vi.mock('@/features/security/components/review/random-review-queue', () => ({
  RandomReviewQueue: () => <div data-testid="random-review-queue">Random Review Queue</div>
}));

vi.mock('@/features/security/components/ledger/ledger-explorer', () => ({
  LedgerExplorer: () => <div data-testid="ledger-explorer">Ledger Explorer</div>
}));

const queryClient = new QueryClient();

describe('Security & Audit Center', () => {
  const renderWithProviders = (component: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        {component}
      </QueryClientProvider>
    );
  };

  it('renders all tabs and defaults to overview', () => {
    renderWithProviders(<SecurityAndAuditCenter />);
    expect(screen.getByText('Security & Audit Center')).toBeInTheDocument();
    
    // Check tabs exist
    expect(screen.getByRole('tab', { name: /Overview/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Audit Explorer/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Approvals Inbox/i })).toBeInTheDocument();

    // Default tab content is visible
    expect(screen.getByTestId('chain-integrity-card')).toBeInTheDocument();
  });

  it('switches to explorer tab when clicked', async () => {
    renderWithProviders(<SecurityAndAuditCenter />);
    
    const explorerTab = screen.getByRole('tab', { name: /Audit Explorer/i });
    fireEvent.click(explorerTab);

    await waitFor(() => {
      expect(screen.getByTestId('audit-explorer')).toBeInTheDocument();
    });
  });
});
