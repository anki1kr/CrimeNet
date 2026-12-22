import { parsePagination } from '../validations/pagination.validation.js';
import type { Request, Response } from 'express';
import { caseRepository } from '../repositories/case.repository.js';
import { createCaseBodySchema, updateCaseBodySchema, refusedEdit, type CaseStatus } from '../validations/case.validation.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { buildCaseScope } from '../auth/case-access.service.js';
import { logAuditAction } from '../audit/audit.service.js';
import { requestZoneRefresh } from '../graph/request-projection.js';
import prisma from '../lib/db.js';
import type { Prisma } from '../generated/prisma/client.js';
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
  const { offenceSectionIds = [], ...body } = createCaseBodySchema.parse(req.body);
  const user = getSessionUser(req);

  // An inspector, and a supervisor attached to a station, register cases for that station only.
  const bound = user.role === 'INSPECTOR' || (user.role === 'SUPERVISOR' && !!user.policeStationId);
  if (bound && body.policeStationId !== user.policeStationId) {
    throw AppError.forbidden(403, 'You can only create cases for your own police station.');
  }

  const station = await prisma.policeStation.findUnique({ where: { id: body.policeStationId }, select: { id: true } });
  if (!station) throw AppError.badRequest(400, 'Police station not found.');

  const sectionIds = [...new Set(offenceSectionIds)];
  if (sectionIds.length > 0) {
    const known = await prisma.offenceSection.count({ where: { id: { in: sectionIds }, isActive: true } });
    if (known !== sectionIds.length) throw AppError.badRequest(400, 'Unknown offence section.');
  }

  // The officer who registers the case is assigned to it; without this an inspector
  // could not open what they had just created.
  const newCase = await caseRepository.create({
    ...body,
    offenceSectionId: sectionIds[0],
    offenceSections: { create: sectionIds.map((offenceSectionId) => ({ offenceSectionId, addedById: user.id })) },
    assignments: { create: { userId: user.id, role: 'OWNER', grantedById: user.id } },
  });
  await logAuditAction({
    userId: user.id,
    action: 'CASE_CREATE',
    caseId: newCase.id,
    resourceType: 'case',
    resourceId: newCase.id,
  });
  await requestZoneRefresh();
  AppResponse.created(res, 'Case created successfully.', newCase);
}

/** A list row: the case, its station and the officers currently assigned to it. */
function caseListSelect() {
  return {
    id: true,
    firNumber: true,
    firYear: true,
    policeStationId: true,
    offenseType: true,
    narrative: true,
    status: true,
    classification: true,
    legalHold: true,
    occurredAt: true,
    registeredAt: true,
    createdAt: true,
    updatedAt: true,
    policeStation: { select: { id: true, name: true } },
    assignments: {
      where: { revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      select: { role: true, user: { select: { id: true, name: true } } },
    },
  } satisfies Prisma.CaseSelect;
}

export async function getCases(req: Request, res: Response): Promise<void> {
  const user = getSessionUser(req);
  const { page, pageSize } = parsePagination(req.query);
  const scopeWhere = await buildCaseScope(user);
  const result = await caseRepository.findPaginated(
    scopeWhere as any,
    page,
    pageSize,
    [{ updatedAt: 'desc' }, { id: 'asc' }],
    caseListSelect(),
  );
  AppResponse.ok(res, 'Cases fetched successfully.', result);
}

export async function getCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  // Case access is already checked by requirePermission caseResolver in the route.
  const c = await caseRepository.findById(id);
  if (!c) throw AppError.notFound(404, `Case ${id} not found.`);
  AppResponse.ok(res, 'Case fetched successfully.', c);
}

/** What the map scores are worked out from. */
const ON_THE_MAP = ['latitude', 'longitude', 'offenseType', 'occurredAt', 'policeStationId'];

export async function updateCase(req: Request, res: Response): Promise<void> {
  const id = req.params.id as string;
  const body = updateCaseBodySchema.parse(req.body);
  const user = getSessionUser(req);

  const existingCase = await caseRepository.findById(id);
  if (!existingCase) throw AppError.notFound(404, `Case ${id} not found.`);

  if (user.role === 'INSPECTOR' && body.policeStationId && body.policeStationId !== user.policeStationId) {
    throw AppError.forbidden(403, 'You cannot reassign a case to another police station.');
  }

  const refused = refusedEdit((existingCase as { status: CaseStatus }).status, body.status);
  if (refused === 'archived') throw AppError.conflict(409, 'This case is archived and cannot be changed.');
  if (refused === 'archive-by-edit') {
    throw AppError.badRequest(400, 'Use the archive action to archive a case. It needs permission and a reason.');
  }

  const updatedCase = await caseRepository.update(id, body);
  if (ON_THE_MAP.some((field) => field in body)) await requestZoneRefresh();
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
