import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppResponse } from '../types/app-response.js';
import { POLICY_MATRIX } from '../auth/policy/index.js';
import type { Role } from '../auth/policy/types.js';

export const meRouter = Router();

meRouter.get(
  '/permissions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const role = (req.session?.user as any)?.role as Role;
    const matrix = POLICY_MATRIX[role];
    if (!matrix) {
      AppResponse.ok(res, 'Permissions', { role: role ?? null, permissions: [] });
      return;
    }
    
    // We map the matrix into a flat array of { resource, action, scope }
    const permissions: any[] = [];
    for (const [resource, actions] of Object.entries(matrix)) {
      if (actions) {
        for (const [action, scope] of Object.entries(actions)) {
           // We just yield the ones present
           permissions.push({ resource, action, scope });
        }
      }
    }
    
    AppResponse.ok(res, 'Permissions', { role, permissions });
  })
);
