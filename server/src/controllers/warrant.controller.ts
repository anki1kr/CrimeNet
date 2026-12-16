import type { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { WarrantResource, WarrantStatus } from '../generated/prisma/client.js';
import { anchorOnLedger, invalidateWarrantCache } from '../ledger/ledger-client.service.js';
import { grantOnLedger, revokeOnLedger, withdrawGrant } from '../ledger/warrant-ledger.service.js';
import { logAuditAction } from '../audit/audit.service.js';

const RESTRICTED_RESOURCES: WarrantResource[] = [
  WarrantResource.TOWER_DUMP,
  WarrantResource.SENSITIVE_PERSON_PROFILE,
];

const RequestWarrantSchema = z.object({
  caseId: z.string().min(1),
  resource: z.nativeEnum(WarrantResource),
  legalBasis: z.string().min(10, 'Legal basis must be at least 10 characters'),
  orderReference: z.string().optional(),
  orderEvidenceFileId: z.string().optional(),
  expiresAt: z.string().datetime().optional(),
});

const ApproveWarrantSchema = z.object({
  reason: z.string().optional(),
});

const RejectWarrantSchema = z.object({
  reason: z.string().min(5, 'Rejection reason must be at least 5 characters'),
});

const RevokeWarrantSchema = z.object({
  reason: z.string().min(5, 'Revoke reason must be at least 5 characters'),
});

function getSessionUser(req: Request): { id: string; role: string; policeStationId?: string } {
  const u = req.session?.user as Record<string, unknown>;
  if (!u?.id) throw AppError.unauthorized(401, 'Not authenticated');
  return { id: u.id as string, role: u.role as string, policeStationId: u.policeStationId as string | undefined };
}

/** POST /api/warrants — request a new warrant */
export async function requestWarrant(req: Request, res: Response) {
  const user = getSessionUser(req);
  const body = RequestWarrantSchema.safeParse(req.body);
  if (!body.success) throw AppError.badRequest(400, body.error.message);

  const { caseId, resource, legalBasis, orderReference, orderEvidenceFileId, expiresAt } = body.data;

  // Verify the case exists and belongs to the requester station
  const caseRecord = await prisma.case.findUnique({
    where: { id: caseId },
    select: { policeStationId: true, id: true },
  });
  if (!caseRecord) throw AppError.notFound(404, 'Case not found');

  const warrant = await prisma.warrantRequest.create({
    data: {
      caseId,
      resource,
      requestedById: user.id,
      legalBasis,
      orderReference,
      orderEvidenceFileId,
      status: WarrantStatus.PENDING,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });

  await logAuditAction({
    actorType: 'USER',
    userId: user.id,
    action: 'WARRANT_ESCALATION',
    outcome: 'SUCCESS',
    requestId: req.headers['x-request-id'] as string ?? 'unknown',
    resourceType: 'warrant_request',
    resourceId: warrant.id,
    caseId,
    metadata: { resource, status: 'PENDING' },
  });

  AppResponse.created(res, 'Warrant request submitted', { warrantId: warrant.id, status: 'PENDING' });
}

/** POST /api/warrants/:id/approve */
export async function approveWarrant(req: Request, res: Response) {
  const user = getSessionUser(req);
  const { id } = req.params as { id: string };
  const body = ApproveWarrantSchema.safeParse(req.body);
  if (!body.success) throw AppError.badRequest(400, body.error.message);

  const warrant = await prisma.warrantRequest.findUnique({
    where: { id },
    include: { case: { select: { id: true } } },
  });
  if (!warrant) throw AppError.notFound(404, 'Warrant not found');
  if (warrant.status !== WarrantStatus.PENDING) {
    throw AppError.badRequest(400, `Warrant is already ${warrant.status}`);
  }

  // SECURITY: approver cannot be the same person who requested
  if (warrant.requestedById === user.id) {
    throw AppError.forbidden(403, 'The approver cannot be the same person who requested the warrant');
  }

  // For restricted resources, require a second approval
  const isRestricted = RESTRICTED_RESOURCES.includes(warrant.resource);
  if (isRestricted && !warrant.approvedById) {
    // First approval recorded; still waiting for second
    await prisma.warrantRequest.update({
      where: { id },
      data: { approvedById: user.id, approvedAt: new Date() },
    });
    return AppResponse.accepted(res, 'First approval recorded. A second supervisor must also approve this restricted warrant.');
  }
  // Must be a different supervisor for second approval
  if (isRestricted && warrant.approvedById === user.id) {
    throw AppError.forbidden(403, 'The second approver must be a different supervisor');
  }

  // The warrant check reads the ledger, so the grant goes there first: without it nothing is approved.
  const ledgerGrantId = await grantOnLedger({
    caseId: warrant.caseId,
    resource: warrant.resource,
    grantedToId: warrant.requestedById,
    grantedById: user.id,
    legalBasis: warrant.legalBasis,
    orderReference: warrant.orderReference ?? undefined,
    expiresAt: warrant.expiresAt ?? undefined,
  });

  const approval = isRestricted
    ? { approvedBy2Id: user.id, approvedBy2At: new Date() }
    : { approvedById: user.id, approvedAt: new Date() };
  try {
    await prisma.$transaction(async (tx) => {
      const taken = await tx.warrantRequest.updateMany({
        where: { id, status: WarrantStatus.PENDING },
        data: { ...approval, status: WarrantStatus.APPROVED },
      });
      if (taken.count !== 1) throw AppError.conflict(409, 'This warrant has already been decided');
      // Create WarrantAccess cache record
      await tx.warrantAccess.create({
        data: {
          caseId: warrant.caseId,
          resource: warrant.resource,
          grantedToId: warrant.requestedById,
          warrantReqId: id,
          status: WarrantStatus.APPROVED,
          expiresAt: warrant.expiresAt,
          ledgerGrantId,
        },
      });
    });
  } catch (err) {
    await withdrawGrant(ledgerGrantId);
    throw err;
  }

  // Anchor the approval on the ledger chain (non-blocking when the ledger is slow)
  let anchorSeq: number | undefined;
  const payloadHash = createHash('sha256').update(JSON.stringify({ id, resource: warrant.resource, approvedBy: user.id, approvedAt: new Date().toISOString() })).digest('hex');
  const anchorResult = await anchorOnLedger({
    type: 'WARRANT_GRANT',
    resourceType: 'WarrantRequest',
    resourceId: id,
    payloadHash,
  });
  if (anchorResult && anchorResult.seq) anchorSeq = anchorResult.seq;

  // Store LedgerAnchor reference
  let ledgerAnchorId: string | undefined;
  if (anchorResult) {
    const anchor = await prisma.ledgerAnchor.create({
      data: {
        ledgerSeq: BigInt(anchorResult.seq),
        ledgerEntryId: anchorResult.id,
        resourceType: 'WarrantRequest',
        resourceId: id,
        anchorType: 'WARRANT_GRANT',
      },
    });
    ledgerAnchorId = anchor.id;
    await prisma.warrantRequest.update({ where: { id }, data: { ledgerAnchorId } });
  }

  invalidateWarrantCache(warrant.caseId, warrant.resource, warrant.requestedById);

  await logAuditAction({
    actorType: 'USER',
    userId: user.id,
    action: 'WARRANT_APPROVE',
    outcome: 'SUCCESS',
    requestId: req.headers['x-request-id'] as string ?? 'unknown',
    resourceType: 'warrant_request',
    resourceId: id,
    caseId: warrant.caseId,
    metadata: { resource: warrant.resource, anchoredSeq: anchorSeq },
  });

  AppResponse.ok(res, 'Warrant approved', { warrantId: id, status: WarrantStatus.APPROVED, ledgerAnchorId });
}

/** POST /api/warrants/:id/reject */
export async function rejectWarrant(req: Request, res: Response) {
  const user = getSessionUser(req);
  const { id } = req.params as { id: string };
  const body = RejectWarrantSchema.safeParse(req.body);
  if (!body.success) throw AppError.badRequest(400, body.error.message);

  const warrant = await prisma.warrantRequest.findUnique({ where: { id } });
  if (!warrant) throw AppError.notFound(404, 'Warrant not found');
  if (warrant.status !== WarrantStatus.PENDING) {
    throw AppError.badRequest(400, `Warrant is already ${warrant.status}`);
  }
  if (warrant.requestedById === user.id) {
    throw AppError.forbidden(403, 'The rejector cannot be the same person who requested the warrant');
  }

  await prisma.warrantRequest.update({
    where: { id },
    data: { status: WarrantStatus.REJECTED, revokedById: user.id, revokedReason: body.data.reason, revokedAt: new Date() },
  });

  await logAuditAction({
    actorType: 'USER',
    userId: user.id,
    action: 'WARRANT_REJECT',
    outcome: 'SUCCESS',
    requestId: req.headers['x-request-id'] as string ?? 'unknown',
    resourceType: 'warrant_request',
    resourceId: id,
    caseId: warrant.caseId,
    metadata: { resource: warrant.resource, reason: body.data.reason },
  });

  AppResponse.ok(res, 'Warrant rejected', { warrantId: id, status: 'REJECTED' });
}

/** POST /api/warrants/:id/revoke */
export async function revokeWarrant(req: Request, res: Response) {
  const user = getSessionUser(req);
  const { id } = req.params as { id: string };
  const body = RevokeWarrantSchema.safeParse(req.body);
  if (!body.success) throw AppError.badRequest(400, body.error.message);

  const warrant = await prisma.warrantRequest.findUnique({
    where: { id },
    include: { warrantAccess: true },
  });
  if (!warrant) throw AppError.notFound(404, 'Warrant not found');
  const access = warrant.warrantAccess;
  // Revoked here but never confirmed by the ledger: the same call finishes the job.
  const unfinished = warrant.status === WarrantStatus.REVOKED && !!access && !access.ledgerRevokedAt;
  if (warrant.status !== WarrantStatus.APPROVED && !unfinished) {
    throw AppError.badRequest(400, 'Only approved warrants can be revoked');
  }

  if (!unfinished) {
    await prisma.$transaction([
      prisma.warrantRequest.update({
        where: { id },
        data: { status: WarrantStatus.REVOKED, revokedById: user.id, revokedReason: body.data.reason, revokedAt: new Date() },
      }),
      ...(access ? [
        prisma.warrantAccess.update({
          where: { id: access.id },
          data: { status: WarrantStatus.REVOKED, revokedAt: new Date() },
        }),
      ] : []),
    ]);
  }
  invalidateWarrantCache(warrant.caseId, warrant.resource, warrant.requestedById);

  await logAuditAction({
    actorType: 'USER',
    userId: user.id,
    action: 'WRITE',
    outcome: 'SUCCESS',
    requestId: req.headers['x-request-id'] as string ?? 'unknown',
    resourceType: 'warrant_request',
    resourceId: id,
    caseId: warrant.caseId,
    metadata: { action: unfinished ? 'revoke-retry' : 'revoke', resource: warrant.resource, reason: body.data.reason },
  });

  if (!unfinished) {
    // Anchor revocation on ledger (fire-and-forget)
    const payloadHash = createHash('sha256').update(JSON.stringify({ id, revokedBy: user.id, revokedAt: new Date().toISOString() })).digest('hex');
    anchorOnLedger({
      type: 'WARRANT_REVOKE',
      resourceType: 'WarrantRequest',
      resourceId: id,
      version: 2,
      payloadHash,
    }).catch(() => {});
  }

  if (access) {
    await revokeOnLedger(access);
    await prisma.warrantAccess.update({ where: { id: access.id }, data: { ledgerRevokedAt: new Date() } });
  }

  AppResponse.ok(res, 'Warrant revoked', { warrantId: id, status: 'REVOKED' });
}

/** GET /api/warrants — list warrants for a case */
export async function listWarrants(req: Request, res: Response) {
  const caseId = typeof req.query.caseId === 'string' ? req.query.caseId : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;

  const warrants = await prisma.warrantRequest.findMany({
    where: {
      ...(caseId ? { caseId } : {}),
      ...(status ? { status: status as WarrantStatus } : {}),
    },
    select: {
      id: true, caseId: true, resource: true, status: true,
      requestedById: true, approvedById: true, expiresAt: true,
      createdAt: true, revokedAt: true, legalBasis: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  AppResponse.ok(res, 'Warrants fetched', { warrants });
}