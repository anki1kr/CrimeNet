import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { InspectorDashboard } from '@/features/dashboard/components/inspector-dashboard';
import { SupervisorDashboard } from '@/features/dashboard/components/supervisor-dashboard';
import { AuditDashboard } from '@/features/dashboard/components/audit-dashboard';
import { AdminDashboard } from '@/features/dashboard/components/admin-dashboard';
import type { DashboardSummary } from '@/features/dashboard/api/use-dashboard-summary';

describe('Dashboard Components by Role', () => {
  const inspectorData: DashboardSummary = {
    role: 'INSPECTOR',
    openCases: [
      {
        id: 'case-101',
        title: 'Operation Blue Falcon',
        evidenceReadiness: 85,
        updatedAt: '2026-09-24T06:00:00Z',
      },
    ],
    evidencePipeline: {
      processing: 3,
      failed: 1,
      needsReview: 2,
    },
    accessRequests: [
      {
        id: 'req-1',
        resourceId: 'evidence-88',
        status: 'PENDING',
      },
    ],
    reviewTasks: {
      entityResolution: 4,
      faceCandidates: 2,
    },
    groupNotices: [
      {
        id: 'notice-1',
        message: 'Cross-station query on Case #101',
        timestamp: '2026-09-24T05:30:00Z',
      },
    ],
    recentActivity: [
      {
        id: 'act-1',
        action: 'EVIDENCE_UPLOAD',
        timestamp: '2026-09-24T05:00:00Z',
      },
    ],
    lastUpdated: '2026-09-24T06:00:00Z',
  };

  const supervisorData: DashboardSummary = {
    role: 'SUPERVISOR',
    approvalsQueue: [
      {
        id: 'appr-1',
        type: 'CASE_EXPORT',
        requester: {
          id: 'u-1',
          name: 'Inspector Vijay',
          role: 'INSPECTOR',
          station: 'Central Station',
          activeGrants: 2,
        },
        slaDeadline: '2026-09-24T08:00:00Z',
        urgency: 'URGENT',
      },
    ],
    teamCaseload: {
      active: 12,
      stalled: 2,
      avgAgeDays: 14,
    },
    exportsAwaiting: 3,
    warrantsAwaiting: 1,
    recentIncidents: [
      {
        id: 'inc-1',
        title: 'Robbery near Market',
        lat: 19.076,
        lng: 72.8777,
      },
    ],
    approvalQuality: {
      score: 94,
      trend: 3,
    },
    lastUpdated: '2026-09-24T06:00:00Z',
  };

  const auditData: DashboardSummary = {
    role: 'AUDIT_LOGGER',
    securityPosture: {
      auditChainIntact: true,
      lastVerified: '2026-09-24T05:00:00Z',
      lastExternalCheckpoint: '2026-09-24T04:00:00Z',
    },
    alertsBySeverity: {
      critical: 2,
      high: 5,
      medium: 8,
      low: 12,
    },
    tripwireHits: 3,
    reviewQueueCompletion: 88,
    breakGlassUses: 1,
    lastUpdated: '2026-09-24T06:00:00Z',
  };

  const adminData: DashboardSummary = {
    role: 'ADMIN',
    users: { total: 45, activeToday: 18 },
    invites: { pending: 3, expiringSoon: 1 },
    mfaAdoption: 92,
    systemHealth: { queueDepth: 0, providerStatus: 'HEALTHY', vectorDrift: 0, graphDrift: 0 },
    backupStatus: {
      lastBackup: '2026-09-24T04:00:00Z',
      lastRestoreDrill: '2026-09-20T00:00:00Z',
      status: 'SUCCESS',
    },
    lastUpdated: '2026-09-24T06:00:00Z',
  };

  describe('Role-specific Rendering', () => {
    it('renders InspectorDashboard when role is INSPECTOR', () => {
      render(<InspectorDashboard data={inspectorData} />);
      expect(screen.getByText('Investigator Workspace')).toBeInTheDocument();
      expect(screen.getByText('Operation Blue Falcon')).toBeInTheDocument();
      expect(screen.getByText('Active Cases')).toBeInTheDocument();
      expect(screen.getByText('Processing Evidence')).toBeInTheDocument();
    });

    it('renders SupervisorDashboard when role is SUPERVISOR', () => {
      render(<SupervisorDashboard data={supervisorData} />);
      expect(screen.getByText('Supervisor Command Center')).toBeInTheDocument();
      expect(screen.getByText('Pending Approvals Queue')).toBeInTheDocument();
      expect(screen.getByText('Inspector Vijay')).toBeInTheDocument();
      expect(screen.getByText('Team Caseload')).toBeInTheDocument();
    });

    it('renders AuditDashboard when role is AUDIT_LOGGER and excludes case content', () => {
      render(<AuditDashboard data={auditData} />);
      expect(screen.getByText('Audit & Security Posture')).toBeInTheDocument();
      expect(screen.getByText('Active Alerts')).toBeInTheDocument();
      expect(screen.getByText('Chain Integrity')).toBeInTheDocument();
      expect(screen.getByText('Tripwire Hits')).toBeInTheDocument();
      expect(screen.getByText('Break Glass Events')).toBeInTheDocument();

      // Ensure no case content is rendered in audit view
      expect(screen.queryByText(/Operation Blue Falcon/i)).toBeNull();
      expect(screen.queryByText(/case-/i)).toBeNull();
      expect(screen.queryByText(/Assigned Open Cases/i)).toBeNull();
    });

    it('renders AdminDashboard when role is ADMIN', () => {
      render(<AdminDashboard data={adminData} />);
      expect(screen.getByText('System Administration')).toBeInTheDocument();
      expect(screen.getByText('Total Users')).toBeInTheDocument();
      expect(screen.getByText('MFA Adoption')).toBeInTheDocument();
    });

    it('returns null when components receive a mismatched role', () => {
      const { container: inspectorContainer } = render(
        <InspectorDashboard data={auditData as unknown as DashboardSummary} />
      );
      expect(inspectorContainer.firstChild).toBeNull();

      const { container: supervisorContainer } = render(
        <SupervisorDashboard data={inspectorData as unknown as DashboardSummary} />
      );
      expect(supervisorContainer.firstChild).toBeNull();

      const { container: auditContainer } = render(
        <AuditDashboard data={supervisorData as unknown as DashboardSummary} />
      );
      expect(auditContainer.firstChild).toBeNull();

      const { container: adminContainer } = render(
        <AdminDashboard data={inspectorData as unknown as DashboardSummary} />
      );
      expect(adminContainer.firstChild).toBeNull();
    });
  });

  describe('Empty Database Rendering (Empty States)', () => {
    it('renders empty state for InspectorDashboard when there are 0 cases', () => {
      const emptyInspectorData: DashboardSummary = {
        role: 'INSPECTOR',
        openCases: [],
        evidencePipeline: { processing: 0, failed: 0, needsReview: 0 },
        accessRequests: [],
        reviewTasks: { entityResolution: 0, faceCandidates: 0 },
        groupNotices: [],
        recentActivity: [],
        lastUpdated: '2026-09-24T06:00:00Z',
      };

      render(<InspectorDashboard data={emptyInspectorData} />);
      expect(screen.getByText('No Active Cases')).toBeInTheDocument();
      expect(
        screen.getByText('You do not have any open investigation cases assigned to you.')
      ).toBeInTheDocument();
      expect(screen.getByText('Create New Case')).toBeInTheDocument();
    });

    it('renders empty state for SupervisorDashboard when caseload and queue are empty', () => {
      const emptySupervisorData: DashboardSummary = {
        role: 'SUPERVISOR',
        approvalsQueue: [],
        teamCaseload: {
          active: 0,
          stalled: 0,
          avgAgeDays: 0,
        },
        exportsAwaiting: 0,
        warrantsAwaiting: 0,
        recentIncidents: [],
        approvalQuality: {
          score: 100,
          trend: 0,
        },
        lastUpdated: '2026-09-24T06:00:00Z',
      };

      render(<SupervisorDashboard data={emptySupervisorData} />);
      expect(screen.getByText('No Supervisory Actions')).toBeInTheDocument();
      expect(
        screen.getByText('There are currently no pending approvals or active team cases requiring supervisory review.')
      ).toBeInTheDocument();
      expect(screen.getByText('Review All Station Cases')).toBeInTheDocument();
    });

    it('renders empty state for AuditDashboard when there are 0 alerts and 0 tripwires', () => {
      const emptyAuditData: DashboardSummary = {
        role: 'AUDIT_LOGGER',
        securityPosture: {
          auditChainIntact: true,
          lastVerified: '2026-09-24T06:00:00Z',
          lastExternalCheckpoint: '2026-09-24T06:00:00Z',
        },
        alertsBySeverity: {
          critical: 0,
          high: 0,
          medium: 0,
          low: 0,
        },
        tripwireHits: 0,
        reviewQueueCompletion: 100,
        breakGlassUses: 0,
        lastUpdated: '2026-09-24T06:00:00Z',
      };

      render(<AuditDashboard data={emptyAuditData} />);
      expect(screen.getByText('No Security Alerts')).toBeInTheDocument();
      expect(
        screen.getByText('The audit log is clear. All hash chains are verified and no security alerts or tripwires have been triggered.')
      ).toBeInTheDocument();
      expect(screen.getByText('Verify Ledger Integrity')).toBeInTheDocument();
    });

    it('renders empty state for AdminDashboard when there are 0 users', () => {
      const emptyAdminData: DashboardSummary = {
        role: 'ADMIN',
        users: { total: 0, activeToday: 0 },
        invites: { pending: 0, expiringSoon: 0 },
        mfaAdoption: 0,
        systemHealth: { queueDepth: 0, providerStatus: 'HEALTHY', vectorDrift: 0, graphDrift: 0 },
        backupStatus: {
          lastBackup: '2026-09-24T04:00:00Z',
          lastRestoreDrill: '2026-09-20T00:00:00Z',
          status: 'SUCCESS',
        },
        lastUpdated: '2026-09-24T06:00:00Z',
      };

      render(<AdminDashboard data={emptyAdminData} />);
      expect(screen.getByText('No System Data')).toBeInTheDocument();
      expect(
        screen.getByText('The system has not been initialized with any active data.')
      ).toBeInTheDocument();
      expect(screen.getByText('Initialize System')).toBeInTheDocument();
    });
  });
});
