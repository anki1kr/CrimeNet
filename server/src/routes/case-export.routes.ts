import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { rateLimitSensitive } from '../middleware/perimeter.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { sessionUser } from '../auth/session-user.js';
import { AppResponse } from '../types/app-response.js';
import { createCaseExport } from '../case-export/case-export.service.js';

import { requireStepUpMfa } from '../middleware/mfa.middleware.js';

export const caseExportRouter = Router();

caseExportRouter.use(requireAuth);

const exportBodySchema = z.object({
  filters: z.object({ evidenceIds: z.array(z.string().min(1)).max(500).optional() }).optional(),
});

caseExportRouter.post('/:id/export',
  rateLimitSensitive,
  withAudit('EXPORT', 'case-export'),// Requires case export capability
  requireStepUpMfa,
  requirePermission('case', 'export', {
    caseResolver: (req) => Promise.resolve(req.params.id as string),
  }),
  asyncHandler(async (req, res) => {
    const user = sessionUser(req);
    const { filters } = exportBodySchema.parse(req.body ?? {});

    const record = await createCaseExport(req.params.id as string, user.id, filters ?? {});

    AppResponse.created(res, 'Case export initialized.', record);
  })
);
