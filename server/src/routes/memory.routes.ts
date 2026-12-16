import { Router } from 'express';
import type { Request } from 'express';
import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { MemoryController } from '../controllers/memory.controller.js';

export const memoryRouter = Router();

memoryRouter.use(requireAuth);

// Case is taken from the target resource (path caseId, or the fact's own caseId), never the body.
const caseFromPath = async (req: Request) => req.params.caseId as string | undefined;
const caseFromFact = async (req: Request) => {
  const fact = await prisma.caseFact.findUnique({ where: { id: req.params.id as string }, select: { caseId: true } });
  if (!fact) throw AppError.notFound(404, 'Fact not found');
  return fact.caseId;
};

memoryRouter.get('/cases/:caseId/threads', requirePermission('case', 'read', { caseResolver: caseFromPath }), asyncHandler(MemoryController.listThreads));
memoryRouter.get('/cases/:caseId/journal', requirePermission('case', 'read', { caseResolver: caseFromPath }), asyncHandler(MemoryController.getJournal));
memoryRouter.post('/cases/:caseId/facts', requirePermission('case', 'update', { caseResolver: caseFromPath }), asyncHandler(MemoryController.addFact));

memoryRouter.get('/threads/:id/messages', asyncHandler(MemoryController.getMessages));
memoryRouter.delete('/threads/:id', asyncHandler(MemoryController.deleteThread));

memoryRouter.post('/facts/:id/:action', requirePermission('case', 'update', { caseResolver: caseFromFact }), asyncHandler(MemoryController.updateFactStatus));
