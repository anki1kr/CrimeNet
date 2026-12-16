import { Router } from 'express';
import type { Request } from 'express';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { withAudit } from '../middleware/audit.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppResponse } from '../types/app-response.js';
import { getCaseTimeline } from '../timeline/case-timeline.service.js';

// Mounted at /api/cases/:id/timeline — the case comes from the path.
export const caseTimelineRouter = Router({ mergeParams: true });

caseTimelineRouter.use(requireAuth);

const caseResolver = async (req: Request) => req.params.id as string | undefined;

caseTimelineRouter.get('/',
  withAudit('READ', 'case-timeline', (req) => req.params.id as string),
  requirePermission('case', 'read', { caseResolver }),
  asyncHandler(async (req, res) => {
    AppResponse.ok(res, 'Case timeline fetched.', await getCaseTimeline(req.params.id as string));
  }),
);
