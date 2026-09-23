import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { MemoryController } from '../controllers/memory.controller.js';

export const memoryRouter = Router();

memoryRouter.use(requireAuth);

memoryRouter.get('/cases/:caseId/threads', requirePermission('case', 'read'), asyncHandler(MemoryController.listThreads));
memoryRouter.get('/cases/:caseId/journal', requirePermission('case', 'read'), asyncHandler(MemoryController.getJournal));
memoryRouter.post('/cases/:caseId/facts', requirePermission('case', 'write'), asyncHandler(MemoryController.addFact));

memoryRouter.get('/threads/:id/messages', asyncHandler(MemoryController.getMessages));
memoryRouter.delete('/threads/:id', asyncHandler(MemoryController.deleteThread));

memoryRouter.post('/facts/:id/:action', requirePermission('case', 'write'), asyncHandler(MemoryController.updateFactStatus));
