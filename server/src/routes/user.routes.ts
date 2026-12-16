/** Accounts that already exist, under /api/users. ADMIN only, by the permission matrix. */
import { Router } from 'express';
import { withAudit } from '../middleware/audit.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { endUserSessions, getUsers, restoreUser, suspendUser } from '../controllers/user.controller.js';

const userRouter = Router();

userRouter.get('/',
  withAudit('READ', 'user'), requireAuth, requirePermission('userManagement', 'read'),
  asyncHandler(getUsers),
);

// The three changes write their own audit entry, naming what was done.
userRouter.post('/:id/suspend',
  requireAuth, requirePermission('userManagement', 'write'), asyncHandler(suspendUser),
);
userRouter.post('/:id/restore',
  requireAuth, requirePermission('userManagement', 'write'), asyncHandler(restoreUser),
);
userRouter.post('/:id/end-sessions',
  requireAuth, requirePermission('userManagement', 'write'), asyncHandler(endUserSessions),
);

export { userRouter };
