/**
 * Station-scope helper — injects an INSPECTOR's own policeStationId into
 * Prisma `where` objects so write operations are silently constrained to
 * their own station without every controller needing to remember to do it.
 *
 * Usage in repositories (or services that build where clauses):
 *
 *   ```ts
 *   import { withStationScope } from '../auth/station-scope.middleware.js';
 *
 *   const where = withStationScope(role, policeStationId, {
 *     status: 'OPEN',
 *   });
 *   // → for INSPECTOR: { status: 'OPEN', policeStationId: '<their id>' }
 *   // → for ADMIN:     { status: 'OPEN' }
 *   ```
 *
 * Read operations are NOT scoped (INSPECTOR can read all stations — §6.5).
 * Only write operations and station-sensitive reads (like caseExport) should
 * call this helper.
 *
 * For faceMatch specifically, scoping is applied as a Pinecone metadata
 * filter inside face-vector.service.ts (§8.6), not here — Pinecone queries
 * can't accept a SQL WHERE clause.
 */

import { Role } from './rbac.policy.js';
import type { Role as RoleType } from './rbac.policy.js';

/**
 * Returns a Prisma `where`-compatible object with `policeStationId` injected
 * when the caller's role is INSPECTOR. For ADMIN and AUDIT_LOGGER the base
 * where is returned unchanged.
 *
 * @param role              - The calling user's role (from req.session.user.role)
 * @param policeStationId   - The calling user's policeStationId (may be null for ADMIN/AUDIT_LOGGER)
 * @param baseWhere         - The base Prisma where clause to extend
 */
export function withStationScope<T extends Record<string, unknown>>(
  role: RoleType,
  policeStationId: string | null | undefined,
  baseWhere: T,
): T & { policeStationId?: string } {
  if (role === Role.INSPECTOR) {
    // INSPECTOR writes are constrained to their own station.
    // If somehow policeStationId is missing on an INSPECTOR account,
    // inject an impossible value so the query returns nothing rather than
    // accidentally returning everything.
    return {
      ...baseWhere,
      policeStationId: policeStationId ?? '__no_station__',
    };
  }

  // ADMIN and AUDIT_LOGGER — no station restriction on writes.
  return baseWhere;
}
