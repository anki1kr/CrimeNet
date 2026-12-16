import { inngest } from './client.js';
import prisma from '../lib/db.js';
import { logger } from '../utils/logger.js';
import { verifyAuditLog } from '../audit/audit-verify.service.js';

export const verifyAuditChain = inngest.createFunction(
  {
    id: 'verify-audit-chain',
    triggers: [{ cron: '0 2 * * *' }]
  },
  async ({ step }) => {
    return await step.run('verify-chain', async () => {
      const check = await verifyAuditLog();
      if (check.status !== 'invalid') return check;

      logger.error({ failures: check.failures }, '[audit-verify] the audit chain is broken');
      // An alert belongs to a person: every administrator gets one.
      const admins = await prisma.user.findMany({ where: { role: 'ADMIN', banned: false }, select: { id: true } });
      await prisma.securityAlert.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          kind: 'AUDIT_CHAIN_BROKEN',
          severity: 'CRITICAL',
          evidence: { invalidCount: check.invalidCount, firstSeq: check.failures[0]?.seq ?? null },
        })),
      });
      return check;
    });
  }
);
