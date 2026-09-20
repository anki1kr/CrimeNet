import { withAudit } from '../middleware/audit.middleware.js';
﻿import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { handleNlQuery, handleChatQuery, handleResumeQuery } from '../controllers/nl-query.controller.js';
import { uploadSingleFile } from '../middleware/upload.middleware.js';

export const nlQueryRouter = Router();

nlQueryRouter.use(requireAuth);

// POST /api/nl-query — case access checked in controller (caseId in body)
nlQueryRouter.post('/',
  withAudit('RAG_QUERY', 'nl-query'),requirePermission('graph', 'read'),
  asyncHandler(handleNlQuery),
);

// POST /api/nl-query/chat — graph write proposal; case access in controller
nlQueryRouter.post('/chat',
  withAudit('RAG_QUERY', 'nl-query'),requirePermission('graph', 'proposeWrite'),
  uploadSingleFile,
  asyncHandler(handleChatQuery),
);

// POST /api/nl-query/chat/:threadId/resume — requires graph:approveWrite
// Thread ownership + case access checked in controller.
nlQueryRouter.post('/chat/:threadId/resume',
  withAudit('RAG_QUERY', 'nl-query'),requirePermission('graph', 'approveWrite'),
  asyncHandler(handleResumeQuery),
);
