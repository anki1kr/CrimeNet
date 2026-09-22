import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import * as warrantController from '../controllers/warrant.controller.js';

export const warrantRouter = Router();

warrantRouter.use(requireAuth);

// GET /api/warrants?caseId=&status= — list warrants
warrantRouter.get('/',
  withAudit('READ', 'warrant'),
  requirePermission('warrant', 'read'),
  asyncHandler(warrantController.listWarrants),
);

// POST /api/warrants — request a new warrant
warrantRouter.post('/',
  withAudit('WARRANT_ESCALATION', 'warrant'),
  requirePermission('warrant', 'request'),
  asyncHandler(warrantController.requestWarrant),
);

// POST /api/warrants/:id/approve — approve a warrant (SUPERVISOR or higher)
warrantRouter.post('/:id/approve',
  withAudit('WARRANT_APPROVE', 'warrant'),
  requirePermission('warrant', 'approve'),
  asyncHandler(warrantController.approveWarrant),
);

// POST /api/warrants/:id/reject — reject a warrant (SUPERVISOR or higher)
warrantRouter.post('/:id/reject',
  withAudit('WARRANT_REJECT', 'warrant'),
  requirePermission('warrant', 'approve'),
  asyncHandler(warrantController.rejectWarrant),
);

// POST /api/warrants/:id/revoke — revoke an active warrant
warrantRouter.post('/:id/revoke',
  withAudit('WRITE', 'warrant'),
  requirePermission('warrant', 'approve'),
  asyncHandler(warrantController.revokeWarrant),
);