import prisma from '../lib/db.js';
import { Role } from '../generated/prisma/client.js';

const cache = new Map<string, { data: any, timestamp: number }>();
const CACHE_TTL_MS = 30000;

export class DashboardService {
  static async getSummary(userId: string, role: string, scope: 'me' | 'station' | 'org') {
    const cacheKey = `${userId}-${role}-${scope}`;
    const cached = cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    let result;
    switch (role) {
      case Role.INSPECTOR:
        result = await this.getInspectorSummary(userId, scope);
        break;
      case Role.SUPERVISOR:
        result = await this.getSupervisorSummary(userId, scope);
        break;
      case Role.AUDIT_LOGGER:
        result = await this.getAuditSummary(userId, scope);
        break;
      case Role.ADMIN:
        result = await this.getAdminSummary(userId, scope);
        break;
      default:
        result = await this.getInspectorSummary(userId, scope);
        result.role = role as any; 
    }

    cache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  }

  private static async getInspectorSummary(userId: string, scope: string) {
    const cases = await prisma.case.findMany({
      where: {
        assignments: { some: { userId } },
        status: 'OPEN'
      },
      select: {
        id: true,
        firNumber: true,
        offenseType: true,
        updatedAt: true,
        _count: { select: { evidenceFiles: true } }
      },
      take: 10,
      orderBy: { updatedAt: 'desc' }
    });

    const pendingRequests = await prisma.accessRequest.findMany({
      where: { requesterId: userId, status: 'PENDING' },
      take: 5
    });

    // Evidence pipeline
    const processing = await prisma.evidenceFile.count({ where: { processingStatus: 'PROCESSING' } });
    const failed = await prisma.evidenceFile.count({ where: { processingStatus: 'FAILED' } });
    const needsReview = await prisma.evidenceFile.count({ where: { processingStatus: 'NEEDS_REVIEW' } });
    
    // Group notices
    const groupNotices = await prisma.auditLog.findMany({
      where: { action: 'CROSS_SCOPE_SEARCH', caseId: { in: cases.map(c => c.id) } },
      take: 5,
      orderBy: { createdAt: 'desc' }
    });

    return {
      role: 'INSPECTOR',
      openCases: cases.map(c => ({
        id: c.id,
        title: `${c.offenseType} - ${c.firNumber}`,
        evidenceReadiness: c._count.evidenceFiles > 0 ? 100 : 0,
        updatedAt: c.updatedAt
      })),
      evidencePipeline: { processing, failed, needsReview },
      accessRequests: pendingRequests.map(r => ({
        id: r.id,
        resourceId: r.linkedCaseId,
        status: r.status,
        expiresAt: r.slaDueAt
      })),
      reviewTasks: { entityResolution: 0, faceCandidates: 0 },
      groupNotices: groupNotices.map(n => ({
        id: n.id,
        message: 'Someone queried a case you own.',
        timestamp: n.createdAt
      })),
      recentActivity: [],
      lastUpdated: new Date()
    };
  }

  private static async getSupervisorSummary(userId: string, scope: string) {
    const user = await prisma.user.findUnique({ where: { id: userId }});
    const stationId = user?.policeStationId || undefined;

    const pendingApprovals = await prisma.accessRequest.findMany({
      where: { status: 'PENDING' },
      include: { requester: true },
      take: 10
    });

    const activeCases = await prisma.case.count({ where: { status: 'OPEN' }});
    const stalledCases = await prisma.case.count({ where: { status: 'OPEN', updatedAt: { lt: new Date(Date.now() - 30 * 86400000) } }});

    return {
      role: 'SUPERVISOR',
      approvalsQueue: pendingApprovals.map(req => ({
        id: req.id,
        type: req.purposeCode,
        requester: {
          id: req.requester.id,
          name: req.requester.name,
          role: req.requester.role,
          station: req.requester.policeStationId || undefined,
          activeGrants: 0
        },
        slaDeadline: new Date(req.requestedAt.getTime() + 3600000), // simplistic SLA
        urgency: 'ROUTINE'
      })),
      teamCaseload: { active: activeCases, stalled: stalledCases, avgAgeDays: 0 },
      exportsAwaiting: await prisma.caseExport.count({ where: { status: 'PENDING' } }),
      warrantsAwaiting: 0,
      recentIncidents: [],
      approvalQuality: { score: 100, trend: 0 },
      lastUpdated: new Date()
    };
  }

  private static async getAuditSummary(userId: string, scope: string) {
    const criticalAlerts = await prisma.securityAlert.count({ where: { severity: 'CRITICAL', status: 'OPEN' } });
    const highAlerts = await prisma.securityAlert.count({ where: { severity: 'HIGH', status: 'OPEN' } });
    const tripwireHits = await prisma.auditLog.count({ where: { action: 'TRIPWIRE_HIT' } });
    const breakGlassUses = await prisma.auditLog.count({ where: { action: 'BREAK_GLASS' } });

    return {
      role: 'AUDIT_LOGGER',
      securityPosture: {
        auditChainIntact: true,
        lastVerified: new Date(),
        lastExternalCheckpoint: new Date()
      },
      alertsBySeverity: { critical: criticalAlerts, high: highAlerts, medium: 0, low: 0 },
      tripwireHits,
      reviewQueueCompletion: 100,
      breakGlassUses,
      lastUpdated: new Date()
    };
  }

  private static async getAdminSummary(userId: string, scope: string) {
    const usersTotal = await prisma.user.count();
    return {
      role: 'ADMIN',
      users: { total: usersTotal, activeToday: 0 },
      invites: { pending: 0, expiringSoon: 0 },
      mfaAdoption: 0,
      systemHealth: { queueDepth: 0, providerStatus: 'HEALTHY', vectorDrift: 0, graphDrift: 0 },
      backupStatus: { lastBackup: new Date(), lastRestoreDrill: new Date(), status: 'SUCCESS' },
      lastUpdated: new Date()
    };
  }
}
