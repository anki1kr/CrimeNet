/**
 * Audit Log Service — minimal version.
 *
 * Logs actions to the `AuditLog` table for insider-threat tracking.
 * A fuller version with streaming to an external SIEM comes in a later module.
 */
import prisma from '../lib/db.js';
import type { AuditAction } from '../generated/prisma/client.js';

export interface AuditLogInput {
  userId: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export async function logAuditAction(input: AuditLogInput): Promise<void> {
  // Fire-and-forget: do not block the request
  void prisma.auditLog
    .create({
      data: {
        userId: input.userId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        metadata: (input.metadata ?? {}) as any,
        ipAddress: input.ipAddress,
      },
    })
    .catch((err) => {
      console.error('[audit] Failed to write audit log:', err);
    });
}

export interface GetAuditLogsParams {
  page?: number;
  pageSize?: number;
  action?: AuditAction;
  userId?: string;
  startDate?: string;
  endDate?: string;
}

export async function getAuditLogs(params: GetAuditLogsParams) {
  const page = params.page || 1;
  const pageSize = params.pageSize || 50;
  
  const where: any = {};
  if (params.action) where.action = params.action;
  if (params.userId) where.userId = params.userId;
  if (params.startDate || params.endDate) {
    where.createdAt = {};
    if (params.startDate) where.createdAt.gte = new Date(params.startDate);
    if (params.endDate) where.createdAt.lte = new Date(params.endDate);
  }

  const [total, data] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { data, total, page, pageSize };
}
