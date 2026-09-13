import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import * as entityResolutionController from '../controllers/entity-resolution.controller.js';

export const entityResolutionRouter = Router();

// Ensure the user is authenticated
entityResolutionRouter.use(requireAuth);

entityResolutionRouter.get(
  '/candidates',
  requirePermission('entityResolution', 'read'),
  asyncHandler(entityResolutionController.listCandidates)
);

entityResolutionRouter.post(
  '/candidates/:id/confirm',
  requirePermission('entityResolution', 'write'),
  asyncHandler(entityResolutionController.confirmCandidate)
);

entityResolutionRouter.post(
  '/candidates/:id/reject',
  requirePermission('entityResolution', 'write'),
  asyncHandler(entityResolutionController.rejectCandidate)
);
