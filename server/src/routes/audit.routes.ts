import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { getAuditLogs, logAuditAction } from '../audit/audit.service.js';

export const auditRouter = Router();

auditRouter.use(requireAuth);

auditRouter.get(
  '/',
  requirePermission('auditLog', 'read'),
  asyncHandler(async (req, res) => {
    const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
    const userId = sessionUser?.['id'] as string;

    // "Every audit-log read is itself logged (AuditLog.action: READ on the audit-log resource) â€” no read left unaudited."
    await logAuditAction({
      userId,
      action: 'READ' as any,
      resourceType: 'audit-log',
      ipAddress: req.ip,
      metadata: { filters: req.query },
    });

    const result = await getAuditLogs({
      page: parseInt(req.query.page as string) || 1,
      pageSize: parseInt(req.query.pageSize as string) || 50,
      action: req.query.action as any,
      userId: req.query.userId as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
    });

    AppResponse.ok(res, 'Audit logs retrieved.', result);
  })
);
