import { parsePagination } from '../validations/pagination.validation.js';
import type { Request, Response } from 'express';
import { caseRepository } from '../repositories/case.repository.js';
import { createCaseBodySchema, updateCaseBodySchema } from '../validations/case.validation.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { buildCaseScope } from '../auth/case-access.service.js';
import type { Role } from '../auth/policy/types.js';
import { z } from 'zod';

function getSessionUser(req: Request) {
  const s = req.session?.user as Record<string, unknown> | undefined;
  return {
    id: s?.['id'] as string,
    role: s?.['role'] as Role,
    policeStationId: s?.['policeStationId'] as string | undefined,
  };
}

export async function createCase(req: Request, res: Response): Promise<void> {
  const body = createCaseBodySchema.parse(req.body);
  const user = getSessionUser(req);

  // INSPECTOR can only create for their own station
  if (user.role === 'INSPECTOR' && body.policeStationId !== user.policeStationId) {
    throw AppError.forbidden(403, 'You can only create cases for your own police station.');
  }

  const newCase = await caseRepository.create(body);
  AppResponse.created(res, 'Case created successfully.', newCase);
}

export async function getCases(req: Request, res: Response): Promise<void> {
  const user = getSessionUser(req);
  const { page, pageSize } = parsePagination(req.query);
  const scopeWhere = await buildCaseScope(user);
  const result = await caseRepository.findPaginated(scopeWhere as any, page, pageSize);
  AppResponse.ok(res, 'Cases fetched successfully.', result);
}

export async function getCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  // Case access is already checked by requirePermission caseResolver in the route.
  const c = await caseRepository.findById(id);
  if (!c) throw AppError.notFound(404, `Case ${id} not found.`);
  AppResponse.ok(res, 'Case fetched successfully.', c);
}

export async function updateCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const body = updateCaseBodySchema.parse(req.body);
  const user = getSessionUser(req);

  const existingCase = await caseRepository.findById(id);
  if (!existingCase) throw AppError.notFound(404, `Case ${id} not found.`);

  if (user.role === 'INSPECTOR' && body.policeStationId && body.policeStationId !== user.policeStationId) {
    throw AppError.forbidden(403, 'You cannot reassign a case to another police station.');
  }

  const updatedCase = await caseRepository.update(id, body);
  AppResponse.ok(res, 'Case updated successfully.', updatedCase);
}

const archiveBodySchema = z.object({
  reason: z.string().min(1, 'A reason for archiving is required').max(2000),
});

export async function archiveCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const { reason } = archiveBodySchema.parse(req.body);

  const existingCase = await caseRepository.findById(id);
  if (!existingCase) throw AppError.notFound(404, `Case ${id} not found.`);

  if ((existingCase as any).legalHold) {
    throw AppError.badRequest(400, 'Case is under legal hold and cannot be archived.');
  }

  if ((existingCase as any).status === 'ARCHIVED') {
    throw AppError.badRequest(400, 'Case is already archived.');
  }

  await caseRepository.update(id, { status: 'ARCHIVED' } as any);
  AppResponse.ok(res, 'Case archived.', { id, reason });
}
