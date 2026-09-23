import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { requireStepUpMfa } from '../middleware/mfa.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { unmaskController } from '../sensitive/unmask.controller.js';

export const unmaskRouter = Router();

unmaskRouter.use(requireAuth);

unmaskRouter.post(
  '/',
  requireStepUpMfa,
  requirePermission('person', 'viewSensitive'),
  asyncHandler(unmaskController.unmaskPerson)
);
