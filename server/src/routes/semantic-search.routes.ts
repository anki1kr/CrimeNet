import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { handleSemanticSearch } from '../controllers/semantic-search.controller.js';

export const semanticSearchRouter = Router();

// Gated the same as graph (graph: read)
semanticSearchRouter.use(requireAuth);

semanticSearchRouter.get(
  '/',
  requirePermission('graph', 'read'),
  asyncHandler(handleSemanticSearch),
);
