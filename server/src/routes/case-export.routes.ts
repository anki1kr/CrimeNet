import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { createCaseExport } from '../case-export/case-export.service.js';

import { requireStepUpMfa } from '../middleware/mfa.middleware.js';

export const caseExportRouter = Router();

caseExportRouter.use(requireAuth);

caseExportRouter.post('/:id/export',
  withAudit('EXPORT', 'case-export'),// Requires caseExport write capability
  requireStepUpMfa,
  requirePermission('caseExport', 'write'),
  asyncHandler(async (req, res) => {
    const caseId = req.params.id as string;
    if (!caseId) throw AppError.badRequest(400, 'caseId is required');

    const sessionUser = (req as any).session?.user as Record<string, unknown> | undefined;
    const userId = sessionUser?.['id'] as string;
    
    // Optional filters from query or body
    const filters = req.body?.filters || {};

    const record = await createCaseExport(caseId, userId, filters);

    AppResponse.created(res, 'Case export initialized.', record);
  })
);

