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
