import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import {
  createCase,
  getCases,
  getCase,
  updateCase,
  archiveCase,
} from '../controllers/case.controller.js';

export const caseRouter = Router();

caseRouter.use(requireAuth);

caseRouter.post(
  '/',
  requirePermission('case', 'create'),
  asyncHandler(createCase),
);

caseRouter.get(
  '/',
  requirePermission('case', 'read'),
  asyncHandler(getCases),
);

caseRouter.get(
  '/:id',
  requirePermission('case', 'read', {
    caseResolver: (req) => Promise.resolve(req.params.id),
  }),
  asyncHandler(getCase),
);

caseRouter.patch(
  '/:id',
  requirePermission('case', 'update', {
    caseResolver: (req) => Promise.resolve(req.params.id),
  }),
  asyncHandler(updateCase),
);

// Hard delete removed — cases are archived to preserve evidence chain of custody.
caseRouter.post(
  '/:id/archive',
  requirePermission('case', 'archive', {
    caseResolver: (req) => Promise.resolve(req.params.id),
  }),
  asyncHandler(archiveCase),
);
