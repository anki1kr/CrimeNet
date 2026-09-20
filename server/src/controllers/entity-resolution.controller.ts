import { logger } from '../utils/logger.js';
import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import prisma from '../lib/db.js';
import { syncPersonNode } from '../graph/writer/person.writer.js';
import { buildCaseScope } from '../auth/case-access.service.js';
import type { Role } from '../auth/policy/types.js';

function getSessionUser(req: Request) {
  const s = req.session?.user as Record<string, unknown> | undefined;
  return {
    id: s?.['id'] as string,
    role: s?.['role'] as Role,
    policeStationId: s?.['policeStationId'] as string | undefined,
  };
}

/**
 * List pending resolution candidates scoped to cases the caller can access.
 * Fixes: previously returned all candidates system-wide (P04 bug #3).
 */
export async function listCandidates(req: Request, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const user = getSessionUser(req);

  // Build case scope for the caller — only their accessible cases
  const caseScope = await buildCaseScope(user);

  // Scope candidates via sourcePerson->PersonCase->Case or candidatePerson->PersonCase->Case
  const candidates = await prisma.entityResolutionCandidate.findMany({
    where: {
      ...(status ? { status: status as any } : {}),
      OR: [
        { sourcePerson: { caseLinks: { some: { case: caseScope as any } } } },
        { candidatePerson: { caseLinks: { some: { case: caseScope as any } } } },
      ],
    },
    include: {
      sourcePerson: true,
      candidatePerson: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  AppResponse.ok(res, 'Candidates fetched successfully.', candidates);
}

/**
 * Confirm a candidate: merges the source person into the candidate person
 * and marks the candidate as CONFIRMED.
 */
export async function confirmCandidate(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const userId = sessionUser?.['id'] as string | undefined;

  const candidate = await prisma.entityResolutionCandidate.findUnique({
    where: { id },
    include: { sourcePerson: true },
  });

  if (!candidate) {
    throw AppError.notFound(404, 'Candidate not found');
  }

  if (candidate.status !== 'PENDING') {
    throw AppError.badRequest(400, `Candidate is already ${candidate.status}`);
  }

  // Transaction to update candidate and merge people
  await prisma.$transaction(async (tx) => {
    // 1. Mark candidate as CONFIRMED
    await tx.entityResolutionCandidate.update({
      where: { id },
      data: {
        status: 'CONFIRMED',
        reviewedById: userId,
        reviewedAt: new Date(),
      },
    });

    // @ts-ignore
    if (candidate.sourcePerson && candidate.sourcePerson.fullName) {
      // 2. Add the source person's name to the candidate person's aliases (if not already present or same)
      const existingCandidatePerson = await tx.person.findUnique({
        where: { id: candidate.candidatePersonId }
      });
      
      // @ts-ignore
      if (existingCandidatePerson && existingCandidatePerson.fullName !== candidate.sourcePerson.fullName) {
        // @ts-ignore
        if (!existingCandidatePerson.aliases.includes(candidate.sourcePerson.fullName)) {
          await tx.person.update({
            where: { id: candidate.candidatePersonId },
            data: {
              aliases: {
                // @ts-ignore
                push: candidate.sourcePerson.fullName
              }
            }
          });
        }
      }
      
      // Remove the unidentified source person since it's merged
      await tx.person.delete({
        where: { id: candidate.sourcePersonId! }
      });
    }
  });

  // Fire-and-forget: sync the merged Person node into Neo4j after the PG transaction.
  void (async () => {
    const updated = await prisma.person.findUnique({
      where: { id: candidate.candidatePersonId },
    });
    if (updated) {
      await syncPersonNode({
        id: updated.id,
        fullName: updated.fullName,
        aliases: updated.aliases,
        status: updated.status,
        updatedAt: updated.updatedAt,
      }).catch((err) => logger.error(err, '[graph] syncPersonNode failed after ER confirm'));
    }
  })();

  AppResponse.ok(res, 'Success.', { success: true });
}

/**
 * Reject a candidate: leaves the source person as an independent UNIDENTIFIED person,
 * and marks the candidate as REJECTED.
 */
export async function rejectCandidate(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
  const userId = sessionUser?.['id'] as string | undefined;

  const candidate = await prisma.entityResolutionCandidate.findUnique({
    where: { id },
  });

  if (!candidate) {
    throw AppError.notFound(404, 'Candidate not found');
  }

  if (candidate.status !== 'PENDING') {
    throw AppError.badRequest(400, `Candidate is already ${candidate.status}`);
  }

  await prisma.entityResolutionCandidate.update({
    where: { id },
    data: {
      status: 'REJECTED',
      reviewedById: userId,
      reviewedAt: new Date(),
    },
  });

  AppResponse.ok(res, 'Success.', { success: true });
}

