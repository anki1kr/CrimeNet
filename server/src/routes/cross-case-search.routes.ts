import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { handleCrossCaseSearch } from '../controllers/cross-case-search.controller.js';

export const crossCaseSearchRouter = Router();

crossCaseSearchRouter.use(requireAuth);

crossCaseSearchRouter.post('/',
  withAudit('WRITE', 'cross-case-search'),requirePermission('crossCaseSearch', 'read'),
  asyncHandler(handleCrossCaseSearch),
);
