import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { handleSemanticSearch } from '../controllers/semantic-search.controller.js';

export const semanticSearchRouter = Router();

semanticSearchRouter.use(requireAuth);

// Case access resolved in controller (caseId from query param, uses buildCaseScope for access)
semanticSearchRouter.get(
  '/',
  requirePermission('graph', 'read', {
    caseResolver: (req) => Promise.resolve(
      typeof req.query.caseId === 'string' ? req.query.caseId : undefined
    ),
  }),
  asyncHandler(handleSemanticSearch),
);
