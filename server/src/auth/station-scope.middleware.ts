/**
 * Station-scope helper — injects station filter into Prisma where clauses.
 * Updated for P04: new roles SUPERVISOR/ANALYST/FORENSIC_EXPERT.
 *
 * Scoping rules:
 *  INSPECTOR  → station-scoped writes; use buildCaseScope() for reads
 *  SUPERVISOR → station-scoped (same as INSPECTOR for legacy helpers)
 *  ANALYST/FORENSIC_EXPERT → assignment-scoped via buildCaseScope()
 *  ADMIN      → no restriction
 *  AUDIT_LOGGER → no restriction (audit trail reads any resource by design)
 */
import { Role } from './policy/index.js';
import type { Role as RoleType } from './policy/types.js';

// Roles that are scoped to a single police station
const STATION_SCOPED_ROLES: RoleType[] = [Role.INSPECTOR, Role.SUPERVISOR];

/**
 * Returns a Prisma `where`-compatible object with `policeStationId` injected
 * when the caller's role is station-scoped.
 */
export function withStationScope<T extends Record<string, unknown>>(
  role: RoleType,
  policeStationId: string | null | undefined,
  baseWhere: T,
): T & { policeStationId?: string } {
  if (STATION_SCOPED_ROLES.includes(role)) {
    return {
      ...baseWhere,
      policeStationId: policeStationId ?? '__no_station__',
    };
  }
  return baseWhere;
}
