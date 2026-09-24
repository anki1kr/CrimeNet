import { describe, it, expect, beforeEach, vi, mock } from 'bun:test';
import { DashboardService } from './dashboard.service.js';
import { Role } from '../generated/prisma/client.js';

// Since we use the real database, we don't mock it to run the query correctly
// BUT tests should run offline and not depend on db state, so we mock `prisma` instead!
import prisma from '../lib/db.js';



describe('Dashboard Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma as any).case = { findMany: vi.fn(), count: vi.fn() };
    (prisma as any).accessRequest = { findMany: vi.fn(), count: vi.fn() };
    (prisma as any).evidence = { findMany: vi.fn(), count: vi.fn() };
    (prisma as any).auditLog = { findMany: vi.fn(), count: vi.fn() };
    (prisma as any).user = { findUnique: vi.fn(), count: vi.fn() };
    (prisma as any).caseExport = { count: vi.fn() };
    (prisma as any).securityAlert = { count: vi.fn() };
  });

  it('Inspector Summary retrieves cases and evidence stats', async () => {
    (prisma.case.findMany as any).mockResolvedValue([
      { id: '1', firNumber: 'FIR-1', offenseType: 'THEFT', updatedAt: new Date(), _count: { evidenceFiles: 2 } }
    ]);
    (prisma.accessRequest.findMany as any).mockResolvedValue([]);
    (prisma as any).evidenceFile = { count: vi.fn().mockResolvedValue(0) };
    (prisma.auditLog.findMany as any).mockResolvedValue([]);

    const summary = await DashboardService.getSummary('inspector-1', Role.INSPECTOR, 'me');
    expect(summary.role).toBe('INSPECTOR');
    expect(summary.openCases.length).toBe(1);
    expect(summary.evidencePipeline).toBeDefined();
  });

  it('Supervisor Summary retrieves team metrics', async () => {
    (prisma.user.findUnique as any).mockResolvedValue({ id: 'supervisor-1' });
    (prisma.accessRequest.findMany as any).mockResolvedValue([]);
    (prisma.case.count as any).mockResolvedValue(5);
    (prisma.caseExport.count as any).mockResolvedValue(2);

    const summary = await DashboardService.getSummary('supervisor-1', Role.SUPERVISOR, 'station');
    expect(summary.role).toBe('SUPERVISOR');
    expect(summary.teamCaseload.active).toBe(5);
    expect(summary.exportsAwaiting).toBe(2);
  });

  it('Audit Summary retrieves security posture without case content', async () => {
    (prisma.securityAlert.count as any).mockResolvedValue(3);
    (prisma.auditLog.count as any).mockResolvedValue(10);

    const summary = await DashboardService.getSummary('auditor-1', Role.AUDIT_LOGGER, 'org');
    expect(summary.role).toBe('AUDIT_LOGGER');
    expect(summary.alertsBySeverity.critical).toBe(3);
    expect(summary.tripwireHits).toBe(10);
    expect((summary as any).openCases).toBeUndefined();
  });

  it('Admin Summary retrieves system health and users', async () => {
    (prisma.user.count as any).mockResolvedValue(100);

    const summary = await DashboardService.getSummary('admin-1', Role.ADMIN, 'org');
    expect(summary.role).toBe('ADMIN');
    expect(summary.users.total).toBe(100);
    expect(summary.systemHealth).toBeDefined();
    expect((summary as any).openCases).toBeUndefined();
  });
});
