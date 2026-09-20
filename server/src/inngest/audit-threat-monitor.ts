import { inngest } from './client.js';
import prisma from '../lib/db.js';
import { logger } from '../utils/logger.js';

export const auditThreatMonitor = inngest.createFunction(
  { 
    id: 'audit-threat-monitor',
    triggers: [{ cron: '*/5 * * * *' }]
  },
  async ({ step }) => {
    // 1. Fetch recent activity (last 5 mins) to find active users
    const recentActivity = await step.run('fetch-recent-activity', async () => {
      const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
      return await prisma.auditLog.groupBy({
        by: ['userId'],
        where: {
          createdAt: { gte: fiveMinsAgo },
          userId: { not: null }
        },
        _count: { id: true },
      });
    });

    if (recentActivity.length === 0) return { checkedUsers: 0 };

    const activeUserIds = recentActivity.map(a => a.userId as string);

    // 2. Fetch trailing 30 days of activity for baselining these users
    const baselines = await step.run('compute-baselines', async () => {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      
      const stats = await prisma.auditLog.groupBy({
        by: ['userId', 'action'],
        where: {
          userId: { in: activeUserIds },
          createdAt: { gte: thirtyDaysAgo }
        },
        _count: { id: true }
      });
      
      return stats;
    });

    // 3. Simple threshold checks
    // If a user has done more than 50 exports in 30 days, or if they had 10 denials in 5 minutes
    await step.run('detect-anomalies', async () => {
      const alerts = [];
      const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);

      for (const userId of activeUserIds) {
        // Count recent denials
        const recentDenials = await prisma.auditLog.count({
          where: {
            userId,
            createdAt: { gte: fiveMinsAgo },
            outcome: 'DENIED'
          }
        });

        if (recentDenials >= 5) {
          alerts.push({
            userId,
            kind: 'REPEATED_DENIALS',
            severity: 'HIGH',
            evidence: { recentDenials, timeframe: '5m' }
          });
        }

        // Count bulk exports in last 5 mins
        const recentExports = await prisma.auditLog.count({
          where: {
            userId,
            createdAt: { gte: fiveMinsAgo },
            action: 'EXPORT'
          }
        });

        if (recentExports >= 3) {
          alerts.push({
            userId,
            kind: 'BULK_EXPORT',
            severity: 'CRITICAL',
            evidence: { recentExports, timeframe: '5m' }
          });
        }
      }

      if (alerts.length > 0) {
        await prisma.securityAlert.createMany({
          data: alerts
        });

        logger.warn(`[insider-threat] Generated ${alerts.length} security alerts`);
      }
    });

    return { checkedUsers: activeUserIds.length };
  }
);
