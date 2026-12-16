import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { getAuditLogs } from '../audit/audit.service.js';
import { getAuditStats } from '../audit/audit-stats.service.js';
import { verifyAuditLog } from '../audit/audit-verify.service.js';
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
          res.write(`data: ${JSON.stringify(newLogs.map((log) => ({ ...log, seq: Number(log.seq) })))}\n\n`);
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
    // A broken chain is a result, not a server error: the caller must be able to tell it
    // apart from "the check could not run".
    const check = await verifyAuditLog();
    AppResponse.ok(res, check.status === 'invalid' ? 'Audit chain is INVALID' : 'Audit chain checked.', check);
  })
);
