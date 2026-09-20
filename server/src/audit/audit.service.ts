import { logger } from '../utils/logger.js';
import prisma from '../lib/db.js';
import { inngest } from '../inngest/client.js';
import { auditContextStorage } from '../middleware/audit-context.middleware.js';
import type { AuditAction, ActorType, Outcome } from '../generated/prisma/client.js';
import crypto from 'node:crypto';

export interface AuditEvent {
  action: AuditAction;
  actorType: ActorType;
  outcome: Outcome;
  userId?: string;
  caseId?: string;
  purpose?: string;
  resourceType: string;
  resourceId?: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
}

export const audit = {
  async record(event: AuditEvent): Promise<void> {
    const ctx = auditContextStorage.getStore();
    const requestId = ctx?.requestId ?? crypto.randomUUID();
    const sessionId = ctx?.sessionId ?? null;
    const ipAddress = ctx?.ipAddress ?? null;
    const userAgent = ctx?.userAgent ?? null;

    try {
      await prisma.auditLog.create({
        data: {
          action: event.action,
          actorType: event.actorType,
          outcome: event.outcome,
          userId: event.userId,
          caseId: event.caseId,
          purpose: event.purpose,
          resourceType: event.resourceType,
          resourceId: event.resourceId,
          before: event.before as any,
          after: event.after as any,
          metadata: event.metadata as any,
          requestId,
          sessionId,
          ipAddress,
          userAgent,
        },
      });
    } catch (err) {
      logger.error(err, '[audit] Failed to write audit log:');
      throw err; // FAILS CLOSED
    }
  },

  async recordRead(event: AuditEvent): Promise<void> {
    const ctx = auditContextStorage.getStore();
    const requestId = ctx?.requestId ?? crypto.randomUUID();
    // Dispatch to Inngest outbox
    await inngest.send({
      name: 'audit/log.read',
      data: {
        ...event,
        requestId,
        sessionId: ctx?.sessionId,
        ipAddress: ctx?.ipAddress,
        userAgent: ctx?.userAgent,
      },
    });
  }
};

// Also keep logAuditAction for backwards compatibility with the existing codebase (we'll migrate it soon)
export async function logAuditAction(input: any): Promise<void> {
  const isRead = ['READ', 'GRAPH_QUERY', 'NL_QUERY', 'FACE_MATCH_QUERY', 'SEARCH', 'RAG_QUERY'].includes(input.action);
  const event: AuditEvent = {
    action: input.action,
    actorType: 'USER',
    outcome: 'SUCCESS',
    userId: input.userId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    metadata: input.metadata,
  };

  if (isRead) {
    await audit.recordRead(event);
  } else {
    await audit.record(event);
  }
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
