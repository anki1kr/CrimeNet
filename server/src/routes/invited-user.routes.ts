/**
 * InvitedUser routes — all endpoints under /api/invited-users.
 *
 * ADMIN-only: both endpoints are gated by requirePermission("userManagement").
 *
 * Pattern rules (PATTERNS.md §2):
 *   - asyncHandler is applied HERE, not in controllers.
 *   - Middleware (requireAuth, requirePermission) is applied per-route.
 */

import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import {
  getInvitedUsers,
  createInvite,
} from '../controllers/invited-user.controller.js';

const invitedUserRouter = Router();

/**
 * GET /api/invited-users
 * Returns all InvitedUser rows (ADMIN only).
 */
invitedUserRouter.get(
  '/',
  requireAuth,
  requirePermission('userManagement', 'read'),
  asyncHandler(getInvitedUsers),
);

/**
 * POST /api/invited-users
 * Creates a new invite (ADMIN only).
 * Body: { email, role, policeStationId? }
 */
invitedUserRouter.post(
  '/',
  requireAuth,
  requirePermission('userManagement', 'write'),
  asyncHandler(createInvite),
);

export { invitedUserRouter };
