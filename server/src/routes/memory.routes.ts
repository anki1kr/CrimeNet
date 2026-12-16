import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { sessionUser } from '../auth/session-user.js';
import { assertThreadOwner, findStoredThread } from '../auth/thread-guard.js';
import { MemoryController } from '../controllers/memory.controller.js';

export const memoryRouter = Router();

memoryRouter.use(requireAuth);

// Case is taken from the target resource (path caseId, or the record's own caseId), never the body.
const caseFromPath = async (req: Request) => req.params.caseId as string | undefined;
const caseFromFact = async (req: Request) => {
  const fact = await prisma.caseFact.findUnique({ where: { id: req.params.id as string }, select: { caseId: true } });
  if (!fact) throw AppError.notFound(404, 'Fact not found');
  return fact.caseId;
};

/** A thread is private to its owner: anyone else is told it does not exist. */
const ownThread = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const thread = await findStoredThread(req.params.id as string);
  if (!thread) throw AppError.notFound(404, 'Thread not found');
  assertThreadOwner([thread], sessionUser(req).id);
  res.locals.caseId = thread.caseId;
  next();
});
const caseFromThread = async (req: Request) => req.res?.locals.caseId as string | undefined;

memoryRouter.get('/cases/:caseId/threads', requirePermission('case', 'read', { caseResolver: caseFromPath }), asyncHandler(MemoryController.listThreads));
memoryRouter.get('/cases/:caseId/journal', requirePermission('case', 'read', { caseResolver: caseFromPath }), asyncHandler(MemoryController.getJournal));
memoryRouter.post('/cases/:caseId/facts', requirePermission('case', 'update', { caseResolver: caseFromPath }), asyncHandler(MemoryController.addFact));

memoryRouter.get('/threads/:id/messages', ownThread, requirePermission('case', 'read', { caseResolver: caseFromThread }), asyncHandler(MemoryController.getMessages));
memoryRouter.delete('/threads/:id', ownThread, requirePermission('memory', 'eraseOwn', { caseResolver: caseFromThread }), asyncHandler(MemoryController.deleteThread));

memoryRouter.post('/facts/:id/:action', requirePermission('case', 'update', { caseResolver: caseFromFact }), asyncHandler(MemoryController.updateFactStatus));
