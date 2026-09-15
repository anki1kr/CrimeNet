import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { handleNlQuery, handleChatQuery, handleResumeQuery } from '../controllers/nl-query.controller.js';

export const nlQueryRouter = Router();

// Gated the same as graph (graph: read)
nlQueryRouter.use(requireAuth);

nlQueryRouter.post(
  '/',
  requirePermission('graph', 'read'),
  asyncHandler(handleNlQuery),
);

import { uploadSingleFile } from '../middleware/upload.middleware.js';

nlQueryRouter.post(
  '/chat',
  requirePermission('graphWrite', 'write'),
  uploadSingleFile,
  asyncHandler(handleChatQuery),
);

nlQueryRouter.post(
  '/chat/:threadId/resume',
  requirePermission('graphWrite', 'write'),
  asyncHandler(handleResumeQuery),
);
