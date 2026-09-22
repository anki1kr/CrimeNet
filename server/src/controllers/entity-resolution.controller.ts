import { logger } from '../utils/logger.js';
import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import prisma from '../lib/db.js';
import { buildCaseScope } from '../auth/case-access.service.js';
import type { CaseUser } from '../auth/case-access.service.js';
import type { Role } from '../auth/policy/types.js';
import { anchorOnLedger } from '../ledger/ledger-client.service.js';
import crypto from 'node:crypto';

function getSessionUser(req: Request): CaseUser {
  const s = req.session?.user as Record<string, unknown> | undefined;
  return {
    id: s?.['id'] as string,
    role: s?.['role'] as Role,
  };
}

export async function listCandidates(req: Request, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : 'PENDING';
  const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string || '20', 10)));
  const user = getSessionUser(req);
  const caseScope = await buildCaseScope(user) as any;

  const where: any = { status, case: caseScope };

  const [total, candidates] = await Promise.all([
    prisma.entityResolutionCandidate.count({ where }),
    prisma.entityResolutionCandidate.findMany({
      where,
      include: {
        sourcePerson: true,
        candidatePerson: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    })
  ]);

  AppResponse.ok(res, 'Candidates fetched', { total, page, limit, candidates });
}

export async function getCandidate(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const candidate = await prisma.entityResolutionCandidate.findUnique({
    where: { id },
    include: {
      sourcePerson: {
        include: {
          faceEmbeddings: true,
          ownershipClaims: { include: { phone: true, vehicle: true, bankAccount: true } }
        }
      },
      candidatePerson: {
        include: {
          faceEmbeddings: true,
          ownershipClaims: { include: { phone: true, vehicle: true, bankAccount: true } }
        }
      }
    }
  });

  if (!candidate) {
    throw AppError.notFound(404, 'Candidate not found');
  }

  AppResponse.ok(res, 'Candidate retrieved', candidate);
}

export async function confirmCandidate(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const user = getSessionUser(req);
  const decisionReason = req.body.reason || 'Manually confirmed';

  const candidate = await prisma.entityResolutionCandidate.findUnique({
    where: { id }
  });

  if (!candidate) throw AppError.notFound(404, 'Candidate not found');
  if (candidate.status !== 'PENDING') throw AppError.badRequest(400, `Candidate is already ${candidate.status}`);
  if (!candidate.sourcePersonId) throw AppError.badRequest(400, 'Candidate has no source person');

  const sourceId = candidate.sourcePersonId;
  const targetId = candidate.candidatePersonId;

  const result = await prisma.$transaction(async (tx) => {
    const updateRes = await tx.entityResolutionCandidate.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: 'CONFIRMED',
        reviewedById: user.id,
        reviewedAt: new Date(),
        decisionReason
      }
    });

    if (updateRes.count !== 1) {
      throw AppError.conflict(409, 'Candidate was updated concurrently');
    }

    const sourcePerson = await tx.person.findUnique({
      where: { id: sourceId },
      include: {
        caseLinks: true,
        faceEmbeddings: true,
        ownershipClaims: true,
        coOccurrencesAsA: true,
        coOccurrencesAsB: true,
        associationsAsA: true,
        associationsAsB: true
      }
    });

    const targetPerson = await tx.person.findUnique({
      where: { id: targetId },
      include: { caseLinks: true }
    });

    if (!sourcePerson || !targetPerson) {
      throw AppError.notFound(404, 'Source or target person not found');
    }

    const aliasesToPush = [sourcePerson.fullName, ...sourcePerson.aliases].filter(Boolean) as string[];
    const newAliases = Array.from(new Set([...targetPerson.aliases, ...aliasesToPush]));

    await tx.person.update({
      where: { id: targetId },
      data: { aliases: newAliases }
    });

    const existingLinks = new Set(targetPerson.caseLinks.map(c => `${c.caseId}-${c.role}`));
    for (const link of sourcePerson.caseLinks) {
      const key = `${link.caseId}-${link.role}`;
      if (!existingLinks.has(key)) {
        await tx.personCase.update({
          where: { id: link.id },
          data: { personId: targetId }
        });
        existingLinks.add(key);
      } else {
        await tx.personCase.delete({ where: { id: link.id } });
      }
    }

    await tx.faceEmbedding.updateMany({
      where: { personId: sourceId },
      data: { personId: targetId }
    });

    await tx.ownership.updateMany({
      where: { personId: sourceId },
      data: { personId: targetId }
    });

    await tx.coOccurrence.updateMany({
      where: { personAId: sourceId },
      data: { personAId: targetId }
    });
    await tx.coOccurrence.updateMany({
      where: { personBId: sourceId },
      data: { personBId: targetId }
    });

    await tx.familyOrAssociate.updateMany({
      where: { personAId: sourceId },
      data: { personAId: targetId }
    });
    await tx.familyOrAssociate.updateMany({
      where: { personBId: sourceId },
      data: { personBId: targetId }
    });

    await tx.entityResolutionCandidate.updateMany({
      where: { candidatePersonId: sourceId },
      data: { candidatePersonId: targetId }
    });
    await tx.entityResolutionCandidate.updateMany({
      where: { sourcePersonId: sourceId },
      data: { sourcePersonId: targetId }
    });

    await tx.person.update({
      where: { id: sourceId },
      data: { mergedIntoId: targetId }
    });

    const mergeRecord = await tx.personMerge.create({
      data: {
        sourceId,
        targetId,
        mergedById: user.id,
        reason: decisionReason,
        sourceSnapshot: sourcePerson as any,
      }
    });

    await tx.outboxEvent.create({
      data: {
        topic: 'person.merged',
        payload: { mergeId: mergeRecord.id, sourceId, targetId }
      }
    });

    return mergeRecord;
  });

  const payloadHash = crypto.createHash('sha256').update(JSON.stringify({
    action: 'CONFIRM_CANDIDATE',
    candidateId: id,
    sourceId,
    targetId,
    reason: decisionReason
  })).digest('hex');

  await anchorOnLedger({
    type: 'EVIDENCE_HASH',
    resourceType: 'EntityResolutionCandidate',
    resourceId: id,
    payloadHash
  }).catch(err => logger.error(err, '[ledger] Failed to anchor ER decision'));

  AppResponse.ok(res, 'Candidate confirmed and merged', { mergeId: result.id });
}

export async function rejectCandidate(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const user = getSessionUser(req);
  const decisionReason = req.body.reason || 'Manually rejected';

  const updateRes = await prisma.entityResolutionCandidate.updateMany({
    where: { id, status: 'PENDING' },
    data: {
      status: 'REJECTED',
      reviewedById: user.id,
      reviewedAt: new Date(),
      decisionReason
    }
  });

  if (updateRes.count !== 1) {
    throw AppError.conflict(409, 'Candidate not found or already processed');
  }

  const payloadHash = crypto.createHash('sha256').update(JSON.stringify({
    action: 'REJECT_CANDIDATE',
    candidateId: id,
    reason: decisionReason
  })).digest('hex');

  await anchorOnLedger({
    type: 'EVIDENCE_HASH',
    resourceType: 'EntityResolutionCandidate',
    resourceId: id,
    payloadHash
  }).catch(err => logger.error(err, '[ledger] Failed to anchor ER decision'));

  AppResponse.ok(res, 'Candidate rejected', null);
}

export async function bulkReject(req: Request, res: Response): Promise<void> {
  const { ids, reason } = req.body as { ids: string[]; reason?: string };
  if (!ids || !ids.length) throw AppError.badRequest(400, 'ids array required');
  const user = getSessionUser(req);

  const updateRes = await prisma.entityResolutionCandidate.updateMany({
    where: { id: { in: ids }, status: 'PENDING' },
    data: {
      status: 'REJECTED',
      reviewedById: user.id,
      reviewedAt: new Date(),
      decisionReason: reason || 'Bulk rejected'
    }
  });

  AppResponse.ok(res, `Bulk rejected ${updateRes.count} candidates`, { count: updateRes.count });
}

export async function undoMerge(req: Request, res: Response): Promise<void> {
  const mergeId = req.params.id as string;
  const user = getSessionUser(req);

  const merge = await prisma.personMerge.findUnique({ where: { id: mergeId } });
  if (!merge) throw AppError.notFound(404, 'Merge not found');
  if (merge.undoneAt) throw AppError.badRequest(400, 'Merge already undone');

  await prisma.$transaction(async (tx) => {
    await tx.personMerge.update({
      where: { id: mergeId },
      data: { undoneAt: new Date() }
    });

    await tx.person.update({
      where: { id: merge.sourceId },
      data: { mergedIntoId: null }
    });

    await tx.outboxEvent.create({
      data: {
        topic: 'person.unmerged',
        payload: { mergeId, sourceId: merge.sourceId, targetId: merge.targetId }
      }
    });
  });

  AppResponse.ok(res, 'Merge undone', null);
}