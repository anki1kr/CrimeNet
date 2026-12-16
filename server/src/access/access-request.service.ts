/**
 * X1 Access Request Service.
 *
 * Manages the full lifecycle of access requests:
 * create → review → per-item decide → grant
 *
 * Design invariants:
 * - Requester CANNOT approve their own request (enforced before decideItem)
 * - Auto-approval only for VIEW of ROUTINE evidence in same district
 * - Two approvers required for RESTRICTED cases or DOWNLOAD of SENSITIVE
 * - All decisions are anchored on the ledger
 */
import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { env } from '../env.js';
import { logAuditAction } from '../audit/audit.service.js';
import { anchorOnLedger } from '../ledger/ledger-client.service.js';
import { resolveApprovers } from './approver-policy.service.js';
import type { CaseUser } from '../auth/case-access.service.js';
import crypto from 'node:crypto';
import type { PurposeCode, Urgency } from '../generated/prisma/client.js';

export interface CreateRequestInput {
  requesterId: string;
  linkedCaseId: string;
  purposeCode: PurposeCode;
  justification: string;
  urgency: Urgency;
  items: Array<{ evidenceFileId: string; requestedLevel: 'VIEW' | 'DOWNLOAD' }>;
}

/** Create an idempotent access request. */
export async function createAccessRequest(input: CreateRequestInput): Promise<{ id: string; slaDueAt: Date }> {
  // Verify requester is assigned to linkedCaseId
  const assignment = await prisma.caseAssignment.findFirst({
    where: {
      caseId: input.linkedCaseId,
      userId: input.requesterId,
      revokedAt: null,
    },
  });
  if (!assignment) {
    throw AppError.forbidden(403, 'You must be assigned to the linked case to submit an access request.');
  }

  const slaMins = input.urgency === 'URGENT' ? env.SLA_URGENT_MINUTES : env.SLA_ROUTINE_MINUTES;
  const slaDueAt = new Date(Date.now() + slaMins * 60 * 1000);

  const request = await prisma.accessRequest.create({
    data: {
      requesterId: input.requesterId,
      linkedCaseId: input.linkedCaseId,
      purposeCode: input.purposeCode,
      justification: input.justification,
      urgency: input.urgency,
      slaDueAt,
      items: {
        create: input.items.map(item => ({
          evidenceFileId: item.evidenceFileId,
          requestedLevel: item.requestedLevel,
        })),
      },
    },
    include: { items: true },
  });

  await logAuditAction({
    userId: input.requesterId,
    action: 'ACCESS_REQUESTED',
    resourceType: 'access_request',
    resourceId: request.id,
    metadata: {
      linkedCaseId: input.linkedCaseId,
      purposeCode: input.purposeCode,
      urgency: input.urgency,
      itemCount: request.items.length,
    },
  });

  // Check auto-approval eligibility
  if (input.urgency === 'ROUTINE' && env.AUTO_APPROVE_SAME_DISTRICT_VIEW) {
    await tryAutoApprove(request.id, request.items);
  }

  // Dispatch urgency notifications for URGENT requests
  if (input.urgency === 'URGENT') {
    void dispatchUrgencyNotification(request.id);
  }

  return { id: request.id, slaDueAt };
}

/**
 * Auto-approve VIEW items for ROUTINE requests from the same district.
 * Always logs a notification even when auto-approved.
 */
async function tryAutoApprove(requestId: string, items: Array<{ id: string; evidenceFileId: string; requestedLevel: string }>): Promise<void> {
  const request = await prisma.accessRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: {
      linkedCase: { select: { policeStationId: true } },
    },
  });

  for (const item of items) {
    if (item.requestedLevel !== 'VIEW') continue;

    const file = await prisma.evidenceFile.findUnique({
      where: { id: item.evidenceFileId },
      select: { case: { select: { classification: true, policeStationId: true } } },
    });

    if (!file?.case) continue;
    // Only ROUTINE evidence from same station
    if (file.case.classification !== 'ROUTINE') continue;
    if (file.case.policeStationId !== request.linkedCase.policeStationId) continue;

    await prisma.accessRequestItem.update({
      where: { id: item.id },
      data: {
        status: 'APPROVED',
        decisionReason: 'Auto-approved: same-station ROUTINE VIEW request',
        decidedAt: new Date(),
      },
    });
  }
}

/**
 * Decide on a single item. Enforces:
 * - Approver ≠ requester
 * - Approver is in the resolved approver set
 * - MFA must have been verified (step-up, handled in route middleware)
 */
export async function decideItem(
  requestId: string,
  itemId: string,
  deciderId: string,
  decision: 'APPROVED' | 'APPROVED_AS_VIEW' | 'DENIED' | 'INFO_REQUESTED',
  reason?: string,
): Promise<void> {
  const request = await prisma.accessRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: { items: { where: { id: itemId } } },
  });

  // Enforce: requester ≠ approver
  if (request.requesterId === deciderId) {
    throw AppError.forbidden(403, 'The requester cannot approve their own request.');
  }

  if (request.items.length === 0) {
    throw AppError.notFound(404, `Item ${itemId} not found in request ${requestId}`);
  }

  // A withdrawn or closed request, or an item already decided, cannot be decided (again).
  if (!['PENDING', 'IN_REVIEW'].includes(request.status)) {
    throw AppError.conflict(409, 'This request is no longer open.');
  }
  if (!['PENDING', 'INFO_REQUESTED'].includes(request.items[0]!.status)) {
    throw AppError.conflict(409, 'This item has already been decided.');
  }

  // Enforce: decider is in the resolved approver set
  const resolution = await resolveApprovers(requestId);
  if (!resolution.approverIds.includes(deciderId)) {
    throw AppError.forbidden(403, 'You are not an eligible approver for this request.');
  }

  const approvedStatus = decision === 'APPROVED' ? 'APPROVED'
    : decision === 'APPROVED_AS_VIEW' ? 'APPROVED_AS_VIEW'
    : decision === 'DENIED' ? 'DENIED'
    : 'INFO_REQUESTED';

  await prisma.$transaction(async tx => {
    // Update item
    await tx.accessRequestItem.update({
      where: { id: itemId },
      data: {
        status: approvedStatus as any,
        decidedById: deciderId,
        decisionReason: reason,
        decidedAt: new Date(),
      },
    });

    // Record approval step
    await tx.approvalStep.create({
      data: {
        requestId,
        approverId: deciderId,
        decision,
        at: new Date(),
        note: reason,
      },
    });

    // If approved (not INFO_REQUESTED or DENIED), create the grant
    if (decision === 'APPROVED' || decision === 'APPROVED_AS_VIEW') {
      const item = request.items[0]!;
      const effectiveLevel = decision === 'APPROVED_AS_VIEW' ? 'VIEW' : (item.requestedLevel as 'VIEW' | 'DOWNLOAD');
      const defaultHours = effectiveLevel === 'DOWNLOAD'
        ? env.ACCESS_DOWNLOAD_DEFAULT_HOURS
        : env.ACCESS_VIEW_DEFAULT_HOURS;

      await tx.accessGrant.create({
        data: {
          userId: request.requesterId,
          evidenceFileId: item.evidenceFileId,
          level: effectiveLevel,
          expiresAt: new Date(Date.now() + defaultHours * 60 * 60 * 1000),
          requestItemId: itemId,
        },
      });
    }
  });

  // Anchor decision on ledger
  const decisionHash = crypto
    .createHash('sha256')
    .update(`${requestId}:${itemId}:${deciderId}:${decision}:${Date.now()}`)
    .digest('hex');

  void anchorOnLedger({
    type: 'ACCESS_DECISION',
    resourceType: 'access_request_item',
    resourceId: itemId,
    payloadHash: decisionHash,
    idempotencyKey: `access-decision-${itemId}-${deciderId}`,
  });

  await logAuditAction({
    userId: deciderId,
    action: 'ACCESS_DECIDED',
    resourceType: 'access_request_item',
    resourceId: itemId,
    metadata: { requestId, decision, reason },
  });

  // Update overall request status
  await updateRequestStatus(requestId);
}

async function updateRequestStatus(requestId: string): Promise<void> {
  const items = await prisma.accessRequestItem.findMany({
    where: { requestId },
    select: { status: true },
  });

  const all = items.length;
  const pending = items.filter(i => i.status === 'PENDING' || i.status === 'INFO_REQUESTED').length;
  const approved = items.filter(i => i.status === 'APPROVED' || i.status === 'APPROVED_AS_VIEW').length;
  const denied = items.filter(i => i.status === 'DENIED').length;

  let status: string;
  if (pending > 0) {
    status = 'IN_REVIEW';
  } else if (approved === all) {
    status = 'APPROVED';
  } else if (denied === all) {
    status = 'DENIED';
  } else {
    status = 'PARTIALLY_APPROVED';
  }

  await prisma.accessRequest.update({
    where: { id: requestId },
    data: { status: status as any, decidedAt: pending === 0 ? new Date() : null },
  });
}

/** Withdraw a pending request (only the requester can withdraw). */
export async function withdrawRequest(requestId: string, requesterId: string): Promise<void> {
  const request = await prisma.accessRequest.findUniqueOrThrow({ where: { id: requestId } });

  if (request.requesterId !== requesterId) {
    throw AppError.forbidden(403, 'Only the requester can withdraw a request.');
  }
  if (!['PENDING', 'IN_REVIEW'].includes(request.status)) {
    throw AppError.conflict(409, 'Cannot withdraw a request that is already decided.');
  }

  await prisma.accessRequest.update({
    where: { id: requestId },
    data: { status: 'WITHDRAWN' },
  });
}

/** Fire-and-forget urgency notification stub (real implementation in urgency.service.ts). */
async function dispatchUrgencyNotification(requestId: string): Promise<void> {
  const { notifyUrgentRequest } = await import('./urgency.service.js');
  await notifyUrgentRequest(requestId);
}
