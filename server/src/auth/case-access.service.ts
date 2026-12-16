/**
 * Case Access Resolution Service (P04 authz v2).
 *
 * resolveCaseAccess(user, caseId, action) answers: is this user allowed to
 * perform `action` on this specific case?
 *
 * Resolution order:
 *   1. ADMIN — denied unless ADMIN_CASE_ACCESS env flag is set.
 *   2. AUDIT_LOGGER — always denied for case content.
 *   3. SUPERVISOR — station-scope match, UNLESS the case is RESTRICTED
 *      (then needs explicit CaseAssignment).
 *   4. INSPECTOR / ANALYST / FORENSIC_EXPERT — CaseAssignment required
 *      (active, non-expired, non-revoked).
 *   5. BreakGlassGrant — last resort; creates BREAK_GLASS audit entry.
 */

import prisma from '../lib/db.js';
import { AppError } from '../types/app-error.js';
import { logAuditAction } from '../audit/audit.service.js';
import { env } from '../env.js';
import type { Role } from './policy/types.js';

export interface CaseUser {
  id: string;
  role: Role;
  policeStationId?: string | null;
}

export interface CaseAccessResult {
  allowed: boolean;
  via: 'assignment' | 'supervisor-scope' | 'admin-flag' | 'break-glass' | 'denied';
  reason?: string;
}

/** What a VIEWER assignment or emergency access may do. Every other action is refused. */
const VIEW_ONLY_ACTIONS: ReadonlySet<string> = new Set(['read', 'readOwn', 'verify', 'search']);

export async function resolveCaseAccess(
  user: CaseUser,
  caseId: string,
  action: string,
): Promise<CaseAccessResult> {
  const { role } = user;

  // AUDIT_LOGGER: never case content
  if (role === 'AUDIT_LOGGER') {
    return { allowed: false, via: 'denied', reason: 'AUDIT_LOGGER cannot access case content' };
  }

  // ADMIN: only if ADMIN_CASE_ACCESS=true
  if (role === 'ADMIN') {
    if (env.ADMIN_CASE_ACCESS) {
      return { allowed: true, via: 'admin-flag' };
    }
    return { allowed: false, via: 'denied', reason: 'ADMIN case content access is disabled' };
  }

  // Fetch the case to check classification + station
  const caseRecord = await prisma.case.findUnique({
    where: { id: caseId },
    select: { id: true, policeStationId: true, classification: true },
  });
  if (!caseRecord) {
    // Case not found — throw 404 here so the caller gets a clean error
    throw AppError.notFound(404, `Case ${caseId} not found`);
  }

  // SUPERVISOR: station-scope, except RESTRICTED cases
  if (role === 'SUPERVISOR') {
    if (caseRecord.classification !== 'RESTRICTED') {
      if (user.policeStationId && caseRecord.policeStationId === user.policeStationId) {
        return { allowed: true, via: 'supervisor-scope' };
      }
    }
    // RESTRICTED — fall through to assignment check
  }

  // Check active CaseAssignment (all roles except ADMIN/AUDIT_LOGGER above)
  const assignment = await prisma.caseAssignment.findFirst({
    where: {
      caseId,
      userId: user.id,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  if (assignment) {
    if (assignment.role === 'VIEWER' && !VIEW_ONLY_ACTIONS.has(action)) {
      return { allowed: false, via: 'denied', reason: 'Your assignment to this case is read-only' };
    }
    return { allowed: true, via: 'assignment' };
  }

  // Check BreakGlassGrant (last resort)
  const breakGlass = await prisma.breakGlassGrant.findFirst({
    where: {
      caseId,
      userId: user.id,
      expiresAt: { gt: new Date() },
    },
  });
  if (breakGlass) {
    if (!VIEW_ONLY_ACTIONS.has(action)) {
      return { allowed: false, via: 'denied', reason: 'Emergency access is view only' };
    }
    // Audit every access via break-glass; no audit record, no access.
    await logAuditAction({
      userId: user.id,
      action: 'BREAK_GLASS',
      resourceType: 'case',
      resourceId: caseId,
      metadata: { grantId: breakGlass.id, expiresAt: breakGlass.expiresAt },
    });
    return { allowed: true, via: 'break-glass' };
  }

  return { allowed: false, via: 'denied', reason: 'No active case assignment found' };
}

/**
 * Asserts case access or throws 403. Call from middleware/controller.
 */
export async function requireCaseAccess(
  user: CaseUser,
  caseId: string,
  action: string,
): Promise<void> {
  const result = await resolveCaseAccess(user, caseId, action);
  if (!result.allowed) {
    throw AppError.forbidden(403, result.reason ?? 'Access to this case is denied');
  }
}

/**
 * Returns a Prisma `where` clause scoping a list query to cases the user
 * can see. Used by getCases(), listCandidates(), semantic search, etc.
 */
export async function buildCaseScope(user: CaseUser): Promise<Record<string, unknown>> {
  const { role } = user;

  if (role === 'AUDIT_LOGGER') {
    return { id: '__never__' }; // no case content ever
  }

  if (role === 'ADMIN') {
    if (env.ADMIN_CASE_ACCESS) return {}; // all cases
    return { id: '__never__' };
  }

  if (role === 'SUPERVISOR') {
    // Station scope, excluding RESTRICTED (unless also assigned)
    const assignedCaseIds = await prisma.caseAssignment.findMany({
      where: { userId: user.id, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      select: { caseId: true },
    });
    const emergency = await prisma.breakGlassGrant.findMany({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      select: { caseId: true },
    });
    const assignedIds = [...assignedCaseIds, ...emergency].map((a) => a.caseId);
    return {
      OR: [
        // Station-scoped non-restricted
        { policeStationId: user.policeStationId ?? '__none__', classification: { not: 'RESTRICTED' } },
        // Any assigned case (including RESTRICTED)
        { id: { in: assignedIds } },
      ],
    };
  }

  // INSPECTOR, ANALYST, FORENSIC_EXPERT — assignment-scoped only
  const assignedCaseIds = await prisma.caseAssignment.findMany({
    where: {
      userId: user.id,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { caseId: true },
  });
  // Also include active break-glass grants
  const breakGlassCaseIds = await prisma.breakGlassGrant.findMany({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    select: { caseId: true },
  });
  const ids = [
    ...assignedCaseIds.map((a) => a.caseId),
    ...breakGlassCaseIds.map((b) => b.caseId),
  ];
  return { id: { in: ids } };
}
