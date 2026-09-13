import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import {
  createCase,
  getCases,
  getCase,
  updateCase,
  deleteCase,
} from '../controllers/case.controller.js';

export const caseRouter = Router();

// Ensure user is authenticated before any case route
caseRouter.use(requireAuth);

caseRouter.post(
  '/',
  requirePermission('case', 'write'),
  asyncHandler(createCase)
);

caseRouter.get(
  '/',
  requirePermission('case', 'read'),
  asyncHandler(getCases)
);

caseRouter.get(
  '/:id',
  requirePermission('case', 'read'),
  asyncHandler(getCase)
);

caseRouter.patch(
  '/:id',
  requirePermission('case', 'write'),
  asyncHandler(updateCase)
);

caseRouter.delete(
  '/:id',
  requirePermission('case', 'write'),
  asyncHandler(deleteCase)
);
