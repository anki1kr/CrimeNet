import { parsePagination } from '../validations/pagination.validation.js';
import type { Request, Response } from 'express';
import { caseRepository } from '../repositories/case.repository.js';
import { createCaseBodySchema, updateCaseBodySchema } from '../validations/case.validation.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { withStationScope } from '../auth/station-scope.middleware.js';
import type { Role } from '../auth/rbac.policy.js';

export async function createCase(req: Request, res: Response): Promise<void> {
  const body = createCaseBodySchema.parse(req.body);
  
  const sessionUser = req.session?.user as Record<string, unknown> | undefined;
  const role = sessionUser?.['role'] as Role | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;

  // Enforce station scope on creation: INSPECTOR can only create for their own station
  if (role === 'INSPECTOR' && body.policeStationId !== policeStationId) {
    throw AppError.forbidden(403, "You can only create cases for your own police station.");
  }

  const newCase = await caseRepository.create(body);
  AppResponse.created(res, 'Case created successfully.', newCase);
}

export async function getCases(req: Request, res: Response): Promise<void> {
  const sessionUser = req.session?.user as Record<string, unknown> | undefined;
  const role = sessionUser?.['role'] as Role | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;

  const { page, pageSize } = parsePagination(req.query);

  const where = withStationScope(role!, policeStationId ?? null, {});
  
  const result = await caseRepository.findPaginated(where, page, pageSize);
  AppResponse.ok(res, 'Cases fetched successfully.', result);
}

export async function getCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  
  const sessionUser = req.session?.user as Record<string, unknown> | undefined;
  const role = sessionUser?.['role'] as Role | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;

  const c = await caseRepository.findById(id);
  if (!c) {
    throw AppError.notFound(404, `Case with id ${id} not found.`);
  }

  if (role === 'INSPECTOR' && c.policeStationId !== policeStationId) {
    throw AppError.forbidden(403, "You do not have access to this case.");
  }

  AppResponse.ok(res, 'Case fetched successfully.', c);
}

export async function updateCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const body = updateCaseBodySchema.parse(req.body);
  
  const sessionUser = req.session?.user as Record<string, unknown> | undefined;
  const role = sessionUser?.['role'] as Role | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;

  const existingCase = await caseRepository.findById(id);
  if (!existingCase) {
    throw AppError.notFound(404, `Case with id ${id} not found.`);
  }

  if (role === 'INSPECTOR' && existingCase.policeStationId !== policeStationId) {
    throw AppError.forbidden(403, "You do not have access to this case.");
  }
  
  if (role === 'INSPECTOR' && body.policeStationId && body.policeStationId !== policeStationId) {
      throw AppError.forbidden(403, "You cannot reassign a case to another police station.");
  }

  const updatedCase = await caseRepository.update(id, body);
  AppResponse.ok(res, 'Case updated successfully.', updatedCase);
}

export async function deleteCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;

  const sessionUser = req.session?.user as Record<string, unknown> | undefined;
  const role = sessionUser?.['role'] as Role | undefined;
  const policeStationId = sessionUser?.['policeStationId'] as string | undefined;

  const existingCase = await caseRepository.findById(id);
  if (!existingCase) {
    throw AppError.notFound(404, `Case with id ${id} not found.`);
  }

  if (role === 'INSPECTOR' && existingCase.policeStationId !== policeStationId) {
    throw AppError.forbidden(403, "You do not have access to this case.");
  }

  await caseRepository.delete(id);
  AppResponse.noContent(res, 'Case deleted successfully.');
}


