import { inngest } from './client.js';
import prisma from '../lib/db.js';
import { logger } from '../utils/logger.js';
import crypto from 'node:crypto';

export const verifyAuditChain = inngest.createFunction(
  { 
    id: 'verify-audit-chain',
    triggers: [{ cron: '0 2 * * *' }] 
  },
  async ({ step }) => {
    return await step.run('verify-chain', async () => {
      const logs = await prisma.auditLog.findMany({
        orderBy: { seq: 'asc' }
      });

      if (logs.length === 0) return { status: 'empty' };

      let prevHash = 'GENESIS';
      let invalidCount = 0;

      for (const log of logs) {
        if (log.prevHash !== prevHash) {
          logger.error(`[audit-verify] Chain broken at seq ${log.seq}! Expected prevHash ${prevHash}, found ${log.prevHash}`);
          invalidCount++;
        }

        const payload = JSON.stringify({
          actorType: log.actorType,
          userId: log.userId,
          action: log.action,
          outcome: log.outcome,
          requestId: log.requestId,
          sessionId: log.sessionId,
          userAgent: log.userAgent,
          caseId: log.caseId,
          purpose: log.purpose,
          resourceType: log.resourceType,
          resourceId: log.resourceId,
          ipAddress: log.ipAddress,
          createdAt: log.createdAt.getTime() / 1000
        });

        const computedHash = crypto.createHash('sha256').update(payload + log.prevHash).digest('hex');

        if (computedHash !== log.entryHash) {
          logger.error(`[audit-verify] Hash mismatch at seq ${log.seq}! Expected ${computedHash}, found ${log.entryHash}`);
          invalidCount++;
        }

        prevHash = log.entryHash;
      }

      if (invalidCount > 0) {
        await prisma.securityAlert.create({
          data: {
            userId: 'SYSTEM',
            kind: 'AUDIT_CHAIN_BROKEN',
            severity: 'CRITICAL',
            evidence: { invalidCount }
          }
        });
      }

      return { status: invalidCount === 0 ? 'valid' : 'invalid', checkedCount: logs.length, invalidCount };
    });
  }
);