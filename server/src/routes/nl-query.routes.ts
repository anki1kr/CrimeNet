import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { handleNlQuery } from '../controllers/nl-query.controller.js';

export const nlQueryRouter = Router();

// Gated the same as graph (graph: read)
nlQueryRouter.use(requireAuth);

nlQueryRouter.post(
  '/',
  requirePermission('graph', 'read'),
  asyncHandler(handleNlQuery),
);
