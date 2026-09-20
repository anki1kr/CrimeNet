/**
 * RBAC middleware — `requirePermission(resource, action)` factory.
 *
 * Usage in route files (not controllers — asyncHandler is in the route):
 *
 *   ```ts
 *   import { requirePermission } from '../auth/rbac.middleware.js';
 *
 *   router.get(
 *     '/cases',
 *     requireAuth,
 *     requirePermission('case', 'read'),
 *     asyncHandler(listCases),
 *   );
 *   ```
 *
 * requireAuth must run before requirePermission so req.session is populated.
 * requirePermission reads `req.session.user.role` — the field set by
 * Better Auth via additionalFields (auth.ts) and stamped by the invite-only
 * hook at first sign-in.
 */

import type { NextFunction, Request, Response } from 'express';
import { RBAC_POLICY, Role } from './rbac.policy.js';
import type { Resource } from './rbac.policy.js';
import { AppError } from '../types/app-error.js';
import { requireWarrantAccess } from '../ledger/warrant-verification.service.js';
import { asyncHandler } from '../utils/async-handler.js';

/**
 * Returns an Express middleware that enforces the RBAC_POLICY for the given
 * resource. The `action` parameter currently disambiguates read vs. write in
 * error messages; per-action rows can be added to RBAC_POLICY if needed.
 *
 * @param resource - The resource type being accessed (e.g. "case", "faceMatch")
 * @param action   - "read" or "write" (informational for now; used in error messages)
 */
export function requirePermission(resource: Resource, action: 'read' | 'write') {
  return asyncHandler(async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    // `role` is an additionalField on the Better Auth User table (auth.ts §user.additionalFields).
    // Better Auth's inferred base Session.user type doesn't include additionalFields,
    // so we read it via a record cast — the value is guaranteed to be there for
    // any user that passed through the invite-only hook.
    const sessionUser = req.session?.user as Record<string, unknown> | undefined;
    const userRole = sessionUser?.['role'] as string | undefined | null;
    const userId = sessionUser?.['id'] as string | undefined;

    if (!userRole || !userId) {
      // Session exists (requireAuth passed) but role is unset — should only
      // happen for users that pre-date the additionalFields migration.
      throw AppError.forbidden(
        403,
        'Your account has no role assigned. Contact your admin.',
      );
    }

    // Validate the stored role string is one of our known Role values.
    if (!Object.values(Role).includes(userRole as Role)) {
      throw AppError.forbidden(403, `Unknown role "${userRole}".`);
    }

    const role = userRole as Role;
    const caps = RBAC_POLICY[role];
    const scopes = caps[resource];

    if (!scopes || scopes.length === 0) {
      throw AppError.forbidden(
        403,
        `Role "${role}" does not have ${action} access to "${resource}".`,
      );
    }

    // SMART CONTRACT ESCALATION GATE
    // Enforce ledger-based warrant checks for highly sensitive resources
    const WARRANTS_REQUIRED = ['faceMatch', 'entityResolution', 'bulkFinancial'];
    if (WARRANTS_REQUIRED.includes(resource)) {
      // Find caseId in params, body, or query
      const caseId = req.params.caseId || req.body?.caseId || req.query.caseId;
      if (!caseId) {
        throw AppError.badRequest(400, `A valid caseId is required in the request to verify blockchain warrants for ${resource}.`);
      }
      
      await requireWarrantAccess(caseId, resource, userId);
    }

    // Access granted — station-scoping (where applicable) is handled
    // separately by station-scope.middleware.ts.
    next();
  });
}

