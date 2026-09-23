import { inngest } from '../inngest/client.js';
import prisma from '../lib/db.js';
import { env } from '../env.js';
import { logger } from '../utils/logger.js';
import { RetentionAction } from '../generated/prisma/client.js';
import { metrics } from './telemetry.js';

export const runRetentionJob = inngest.createFunction(
  { 
    id: 'ops-data-retention', 
    name: 'Data Retention & Pruning',
    triggers: [{ cron: '0 2 * * *' }]
  },
  async ({ step }: { step: any }) => {
    return await step.run('execute-retention', async () => {
      // 1. Fetch policies
      const policies = await prisma.retentionPolicy.findMany();
      if (!policies.length) {
        logger.info('No retention policies defined. Skipping.');
        return { message: 'No policies' };
      }

      const casePolicy = policies.find(p => p.category === 'CASE_DATA');
      const auditPolicy = policies.find(p => p.category === 'AUDIT_LOGS');

      let casesPruned = 0;
      let auditPruned = 0;
      let actionTaken = '';

      if (casePolicy) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - casePolicy.days);

        // Find eligible closed cases NOT on legal hold
        const eligibleCases = await prisma.case.findMany({
          where: {
            status: 'CLOSED',
            legalHold: false,
            updatedAt: { lt: cutoffDate }
          },
          select: { id: true }
        });

        if (eligibleCases.length > 0) {
          const caseIds = eligibleCases.map(c => c.id);
          // In dry-run mode, we would just log. But requirements say "dry-run mode with a report".
          // If this is a real run, apply the action.
          if (env.RETENTION_DRY_RUN) {
            logger.info(`[DRY-RUN] Would apply ${casePolicy.action} to ${caseIds.length} cases.`);
          } else {
            if (casePolicy.action === RetentionAction.SOFT_DELETE) {
              await prisma.case.updateMany({
                where: { id: { in: caseIds } },
                data: { status: 'ARCHIVED' } // Proxy for soft-delete if actual softDelete column doesn't exist
              });
            } else if (casePolicy.action === RetentionAction.ERASE) {
              // Delete everything
              await prisma.case.deleteMany({
                where: { id: { in: caseIds } }
              });
            }
          }
          casesPruned = caseIds.length;
          actionTaken = casePolicy.action;
        }
      }

      if (auditPolicy) {
        // Enforce AUDIT_RETENTION_DAYS (minimum 180 days per CERT-In)
        const minDays = Math.max(auditPolicy.days, parseInt(env.AUDIT_RETENTION_DAYS || '180'));
        const auditCutoff = new Date();
        auditCutoff.setDate(auditCutoff.getDate() - minDays);

        if (env.RETENTION_DRY_RUN) {
          const count = await prisma.auditLog.count({
            where: { createdAt: { lt: auditCutoff } }
          });
          logger.info(`[DRY-RUN] Would erase ${count} audit logs.`);
          auditPruned = count;
        } else {
          const res = await prisma.auditLog.deleteMany({
            where: { createdAt: { lt: auditCutoff } }
          });
          auditPruned = res.count;
        }
      }

      return {
        dryRun: !!env.RETENTION_DRY_RUN,
        casesPruned,
        auditPruned,
        actionTaken
      };
    });
  }
);
