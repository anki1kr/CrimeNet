import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { getAuditLogs, logAuditAction } from '../audit/audit.service.js';

export const auditRouter = Router();

auditRouter.use(requireAuth);

import { z } from 'zod';
import { parsePagination } from '../validations/pagination.validation.js';

const auditQuerySchema = z.object({
  action: z.enum(['CREATE', 'READ', 'UPDATE', 'DELETE', 'SEARCH', 'EXPORT', 'LOGIN', 'LOGOUT']).optional(),
  userId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

auditRouter.get(
  '/',
  requirePermission('auditLog', 'read'),
  asyncHandler(async (req, res) => {
    const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
    const userId = sessionUser?.['id'] as string;

    const { page, pageSize } = parsePagination(req.query);
    const filters = auditQuerySchema.parse(req.query);

    // "Every audit-log read is itself logged (AuditLog.action: READ on the audit-log resource) Ã¢â‚¬â€  no read left unaudited."
    await logAuditAction({
      userId,
      action: 'READ' as any,
      resourceType: 'audit-log',
      ipAddress: req.ip,
      metadata: { filters: req.query },
    });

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
