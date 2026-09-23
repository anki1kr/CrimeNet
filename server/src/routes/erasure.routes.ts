import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { requestErasure, approveErasure, executeErasure } from '../ops/erasure.service.js';
import { AppResponse } from '../types/app-response.js';
import { requireStepUpMfa } from '../middleware/mfa.middleware.js';

export const erasureRouter = Router();

// 1. Request erasure
erasureRouter.post('/request', requireAuth, requireStepUpMfa, requirePermission('system', 'config'), asyncHandler(async (req, res) => {
  const { caseId, reason } = req.body;
  const result = await requestErasure(caseId, req.session!.user.id, reason);
  return AppResponse.created(res, 'Erasure request created', result);
}));

// 2. Approve erasure
erasureRouter.post('/:id/approve', requireAuth, requireStepUpMfa, requirePermission('system', 'config'), asyncHandler(async (req, res) => {
  const result = await approveErasure(String(req.params.id), req.session!.user.id, req.session!.user.role as string);
  return AppResponse.ok(res, 'Erasure approved', result);
}));

// 3. Execute erasure
erasureRouter.post('/:id/execute', requireAuth, requireStepUpMfa, requirePermission('system', 'config'), asyncHandler(async (req, res) => {
  const result = await executeErasure(String(req.params.id));
  return AppResponse.ok(res, 'Erasure executed', result);
}));
