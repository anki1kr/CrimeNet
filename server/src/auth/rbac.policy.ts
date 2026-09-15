/**
 * RBAC policy — single source of truth for all authorization decisions.
 *
 * This object is consumed by:
 *   - `auth/rbac.middleware.ts`  → backend enforcement per-route
 *   - `GET /me/permissions`      → exposed to the frontend for UI gating
 *
 * Role values mirror the `Role` Prisma enum in schema.prisma exactly.
 * Adding a new role requires a schema migration + updating this file.
 *
 * Scope semantics:
 *   "all"    — the user can act on any station's data for this resource
 *   "scoped" — the user can only act on data belonging to their own station
 *              (enforced via withStationScope in station-scope.middleware.ts
 *               and, for faceMatch, via Pinecone metadata filter)
 */

// ── Role ─────────────────────────────────────────────────────────────────────

export const Role = {
  INSPECTOR: 'INSPECTOR',
  ADMIN: 'ADMIN',
  AUDIT_LOGGER: 'AUDIT_LOGGER',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

// ── Action ───────────────────────────────────────────────────────────────────

export type Action = 'read' | 'write';

// ── Resource ─────────────────────────────────────────────────────────────────

export type Resource =
  | 'case'
  | 'person'
  | 'graph'
  | 'graphWrite'
  | 'map'
  | 'faceMatch'
  | 'entityResolution'
  | 'caseExport'
  | 'auditLog'
  | 'userManagement'
  | 'policeStation'
  | 'crossCaseSearch';

// ── Capability entry ─────────────────────────────────────────────────────────

export type Scope = 'all' | 'scoped';

/**
 * For a given resource, an array of scopes granted for that resource.
 * An empty array (or missing key) means no access.
 */
export type ResourceCapabilities = Partial<Record<Resource, Scope[]>>;

// ── Policy matrix ─────────────────────────────────────────────────────────────

/**
 * The capability matrix driving every authorization check in the system.
 *
 * INSPECTOR  — read all / write own-station only.
 *              faceMatch and entityResolution are scoped to own station
 *              (Pinecone filter + SQL WHERE, respectively).
 *
 * ADMIN      — full read + write everywhere; can manage users/stations.
 *
 * AUDIT_LOGGER — read-only across all resources plus the audit log;
 *               cannot write or confirm anything, not even entity candidates.
 *               This role exists specifically for insider-threat detection —
 *               the audit officer should be able to review all activity but
 *               not alter any of it.
 */
export const RBAC_POLICY: Record<Role, ResourceCapabilities> = {
  INSPECTOR: {
    case: ['all'],
    person: ['all'],
    graph: ['all'],
    graphWrite: ['all'],
    map: ['all'],
    faceMatch: ['scoped'],
    entityResolution: ['scoped'],
    caseExport: ['scoped'],
  },
  ADMIN: {
    case: ['all'],
    person: ['all'],
    graph: ['all'],
    graphWrite: ['all'],
    map: ['all'],
    faceMatch: ['all'],
    entityResolution: ['all'],
    caseExport: ['all'],
    auditLog: ['all'],
    userManagement: ['all'],
    policeStation: ['all'],
    crossCaseSearch: ['all'],
  },
  AUDIT_LOGGER: {
    case: ['all'],
    person: ['all'],
    graph: ['all'],
    map: ['all'],
    auditLog: ['all'],
    crossCaseSearch: ['all'],
  },
};

// ── Helper ───────────────────────────────────────────────────────────────────

/**
 * Returns true if `role` has any access (any scope) to the given resource.
 * Does NOT distinguish read vs. write — use `requirePermission` middleware for
 * per-route enforcement; this helper is for quick capability checks in
 * services/controllers that need to branch logic.
 */
export function hasAccess(role: Role, resource: Resource): boolean {
  const caps = RBAC_POLICY[role];
  return Boolean(caps[resource]?.length);
}
