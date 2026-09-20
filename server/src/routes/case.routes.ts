import { withAudit } from '../middleware/audit.middleware.js';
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

caseRouter.post('/',
  withAudit('CASE_CREATE', 'case'),requirePermission('case', 'create'),
  asyncHandler(createCase),
);

caseRouter.get('/',
  withAudit('READ', 'case'),requirePermission('case', 'read'),
  asyncHandler(getCases),
);

caseRouter.get('/:id',
  withAudit('READ', 'case'),requirePermission('case', 'read', {
    caseResolver: (req) => Promise.resolve(req.params.id as string),
  }),
  asyncHandler(getCase),
);

caseRouter.patch('/:id',
  withAudit('CASE_UPDATE', 'case'),requirePermission('case', 'update', {
    caseResolver: (req) => Promise.resolve(req.params.id as string),
  }),
  asyncHandler(updateCase),
);

// Hard delete removed — cases are archived to preserve evidence chain of custody.
caseRouter.post('/:id/archive',
  withAudit('CASE_DELETE', 'case'),requirePermission('case', 'archive', {
    caseResolver: (req) => Promise.resolve(req.params.id as string),
  }),
  asyncHandler(archiveCase),
);
