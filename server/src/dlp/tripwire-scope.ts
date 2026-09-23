/**
 * X2 — Tripwire Scope Helper
 *
 * Every non-AUDIT_LOGGER Prisma query against evidence, person, phone,
 * vehicle, bankAccount, or case must call `tripwireWhere()` to exclude
 * synthetic decoy records from results.
 *
 * Usage:
 *   prisma.evidenceFile.findMany({ where: { caseId, ...tripwireWhere() } })
 */
import type { Role } from '../auth/policy/types.js';

/**
 * Returns `{ isTripwire: false }` for regular queries.
 * AUDIT_LOGGER role bypasses exclusion so they can see tripwire hits.
 */
export function tripwireWhere(role?: Role): { isTripwire?: false } {
  if (role === 'AUDIT_LOGGER') return {};
  return { isTripwire: false };
}

/**
 * Boolean predicate for in-memory filtering when Prisma where isn't used.
 * e.g., filtering arrays returned from graph or vector search.
 */
export function isNotTripwire(isTripwire: boolean, role?: Role): boolean {
  if (role === 'AUDIT_LOGGER') return true;
  return !isTripwire;
}
