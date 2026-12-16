import prisma from '../lib/db.js';
import type { AuditStats } from './audit-stats.schemas.js';
import { lastChainCheck } from './audit-verify.service.js';

export async function getAuditStats(): Promise<AuditStats> {
  const [
    totalEvents,
    deniedEvents,
    tripwireHits,
    breakGlass,
    alertsCritical,
    alertsHigh,
    alertsMedium,
    alertsLow,
    lastLog
  ] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.count({ where: { outcome: 'DENIED' } }),
    prisma.auditLog.count({ where: { action: 'TRIPWIRE_HIT' } }),
    prisma.auditLog.count({ where: { action: 'BREAK_GLASS' } }),
    prisma.securityAlert.count({ where: { severity: 'CRITICAL', status: 'OPEN' } }),
    prisma.securityAlert.count({ where: { severity: 'HIGH', status: 'OPEN' } }),
    prisma.securityAlert.count({ where: { severity: 'MEDIUM', status: 'OPEN' } }),
    prisma.securityAlert.count({ where: { severity: 'LOW', status: 'OPEN' } }),
    prisma.auditLog.findFirst({ orderBy: { seq: 'desc' }, select: { seq: true, createdAt: true } })
  ]);

  const hourly = await prisma.$queryRaw`
    SELECT date_trunc('hour', "createdAt") as hour, count(*) as count
    FROM audit_log
    WHERE "createdAt" >= NOW() - INTERVAL '24 hours'
    GROUP BY hour
    ORDER BY hour ASC;
  ` as { hour: Date; count: bigint | number }[];

  const lastCheck = lastChainCheck();

  return {
    chainIntegrity: {
      latestSeq: lastLog ? Number(lastLog.seq) : 0,
      lastCheck: lastCheck && { status: lastCheck.status, checkedCount: lastCheck.checkedCount, checkedAt: lastCheck.checkedAt }
    },
    eventsPerHour: hourly.map(h => ({ hour: new Date(h.hour).toISOString(), count: Number(h.count) })),
    outcomes: {
      allowed: totalEvents - deniedEvents,
      denied: deniedEvents
    },
    alerts: {
      critical: alertsCritical,
      high: alertsHigh,
      medium: alertsMedium,
      low: alertsLow
    },
    counters: {
      tripwireHits,
      breakGlass
    },
    topAccessedCases: [],
    topActors: []
  };
}
