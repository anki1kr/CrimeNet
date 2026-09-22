import type { Request, Response } from 'express';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import prisma from '../lib/db.js';
import { buildCaseScope } from '../auth/case-access.service.js';
import type { Role } from '../auth/policy/types.js';
import type { CaseUser } from '../auth/case-access.service.js';

function getSessionUser(req: Request): CaseUser {
  const s = req.session?.user as Record<string, unknown> | undefined;
  return {
    id: s?.['id'] as string,
    role: s?.['role'] as Role,
  };
}

export async function getPersonProfile(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const user = getSessionUser(req);
  const caseScope = await buildCaseScope(user) as any;

  const person = await prisma.person.findUnique({
    where: { id },
    include: {
      caseLinks: {
        where: { case: caseScope },
        include: { case: true }
      },
      ownershipClaims: {
        include: { phone: true, vehicle: true, bankAccount: true }
      },
      associationsAsA: { include: { personB: true } },
      associationsAsB: { include: { personA: true } },
      mergesAsTarget: { include: { mergedBy: true } }
    }
  });

  if (!person) {
    throw AppError.notFound(404, 'Person not found');
  }

  AppResponse.ok(res, 'Person profile retrieved', person);
}
