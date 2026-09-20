import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import * as entityResolutionController from '../controllers/entity-resolution.controller.js';
import prisma from '../lib/db.js';

export const entityResolutionRouter = Router();

entityResolutionRouter.use(requireAuth);

// GET /api/entity-resolution/candidates — scoped to caller's accessible cases (in controller)
entityResolutionRouter.get(
  '/candidates',
  requirePermission('entityResolution', 'read'),
  asyncHandler(entityResolutionController.listCandidates),
);

// Resolve caseId from the candidate's source person, not from the client body
async function candidateCaseResolver(req: any): Promise<string | null> {
  const id = req.params.id as string;
  const candidate = await prisma.entityResolutionCandidate.findUnique({
    where: { id },
    select: { sourcePerson: { select: { caseLinks: { select: { caseId: true }, take: 1 } } } },
  });
  return candidate?.sourcePerson?.caseLinks?.[0]?.caseId ?? null;
}

entityResolutionRouter.post(
  '/candidates/:id/confirm',
  requirePermission('entityResolution', 'decide', { caseResolver: candidateCaseResolver }),
  asyncHandler(entityResolutionController.confirmCandidate),
);

entityResolutionRouter.post(
  '/candidates/:id/reject',
  requirePermission('entityResolution', 'decide', { caseResolver: candidateCaseResolver }),
  asyncHandler(entityResolutionController.rejectCandidate),
);
