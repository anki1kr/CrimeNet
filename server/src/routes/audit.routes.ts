import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { getAuditLogs } from '../audit/audit.service.js';
import { getAuditStats } from '../audit/audit-stats.service.js';
import { z } from 'zod';
import { parsePagination } from '../validations/pagination.validation.js';

export const auditRouter = Router();

auditRouter.use(requireAuth);

auditRouter.get(
  '/stats',
  withAudit('READ', 'audit-log'),
  requirePermission('auditLog', 'read'),
  asyncHandler(async (req, res) => {
    const stats = await getAuditStats();
    AppResponse.ok(res, 'Audit stats retrieved.', stats);
  })
);

auditRouter.get(
  '/tail',
  requirePermission('auditLog', 'read'),
  asyncHandler(async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const prisma = (await import('../lib/db.js')).default;
    let lastSeq = -1;
    
    const interval = setInterval(async () => {
      try {
        const newLogs = await prisma.auditLog.findMany({
          where: lastSeq > -1 ? { seq: { gt: lastSeq } } : {},
          orderBy: { seq: 'desc' },
          take: 5
        });
        
        if (newLogs.length > 0 && newLogs[0]) {
          lastSeq = Number(newLogs[0].seq);
          res.write(`data: ${JSON.stringify(newLogs)}\n\n`);
        } else {
          res.write(': keepalive\n\n');
        }
      } catch (err) {
        console.error(err);
      }
    }, 2000);

    req.on('close', () => clearInterval(interval));
  })
);

const auditQuerySchema = z.object({
  action: z.enum(['CREATE', 'READ', 'UPDATE', 'DELETE', 'SEARCH', 'EXPORT', 'LOGIN', 'LOGOUT']).optional(),
  userId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

auditRouter.get(
  '/',
  withAudit('READ', 'audit-log'),
  requirePermission('auditLog', 'read'),
  asyncHandler(async (req, res) => {
    const { page, pageSize } = parsePagination(req.query);
    const filters = auditQuerySchema.parse(req.query);

    const result = await getAuditLogs({
      page,
      pageSize,
      action: filters.action as any,
      userId: filters.userId,
      startDate: filters.startDate,
      endDate: filters.endDate,
    });

    AppResponse.ok(res, 'Audit logs retrieved.', result);
  })
);

auditRouter.get(
  '/verify',
  withAudit('READ', 'audit-log'),
  requirePermission('auditLog', 'read'),
  asyncHandler(async (req, res) => {
    // Manually trigger the verify logic
    const { verifyAuditChain } = await import('../inngest/audit-verify.js');
    const inngest = (await import('../inngest/client.js')).inngest;
    
    // We can either trigger the job, or run the logic synchronously.
    // For the API, we'll run a quick synchronous check like the CLI.
    const prisma = (await import('../lib/db.js')).default;
    const crypto = await import('node:crypto');
    const { logger } = await import('../utils/logger.js');

    const logs = await prisma.auditLog.findMany({ orderBy: { seq: 'asc' } });
    if (logs.length === 0) {
      AppResponse.ok(res, 'Audit chain is empty.', { status: 'empty' });
      return;
    }

    let prevHash = 'GENESIS';
    let invalidCount = 0;
    const failures = [];

    for (const log of logs) {
      if (log.prevHash !== prevHash) {
        failures.push({ seq: log.seq, type: 'prevHash_mismatch', expected: prevHash, found: log.prevHash });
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
        failures.push({ seq: log.seq, type: 'entryHash_mismatch', expected: computedHash, found: log.entryHash });
        invalidCount++;
      }

      prevHash = log.entryHash;
    }

    if (invalidCount > 0) {
      res.status(500).json({ success: false, message: 'Audit chain is INVALID', invalidCount, failures });
      return;
    }

    AppResponse.ok(res, 'Audit chain is valid.', { status: 'valid', checkedCount: logs.length });
  })
);