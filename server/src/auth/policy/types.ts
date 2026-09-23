/**
 * RBAC policy — types for the action-aware permission matrix.
 */

// Roles
export const Role = {
  INSPECTOR:       'INSPECTOR',
  SUPERVISOR:      'SUPERVISOR',
  ANALYST:         'ANALYST',
  FORENSIC_EXPERT: 'FORENSIC_EXPERT',
  ADMIN:           'ADMIN',
  AUDIT_LOGGER:    'AUDIT_LOGGER',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

// Resources
export type Resource =
  | 'case'
  | 'evidence'
  | 'graph'
  | 'entityResolution'
  | 'face'
  | 'warrant'
  | 'audit'
  | 'user'
  | 'station'
  | 'memory'
  | 'system'
  // legacy compat aliases — kept so older callers still compile
  | 'person'
  | 'map'
  | 'faceMatch'
  | 'graphWrite'
  | 'caseExport'
  | 'auditLog'
  | 'userManagement'
  | 'policeStation'
  | 'cdr'
  // legacy compat aliases — kept so older callers still compile
  | 'person'
  | 'map'
  | 'faceMatch'
  | 'graphWrite'
  | 'caseExport'
  | 'auditLog'
  | 'userManagement'
  | 'policeStation'
  | 'crossCaseSearch';

// Actions
export type Action =
  | 'read'   | 'write'          // generic (backward compat)
  | 'create' | 'update'
  | 'archive'| 'assign'
  | 'export' | 'exportSensitive'
  | 'upload' | 'download' | 'verify'
  | 'proposeWrite' | 'approveWrite'
  | 'decide' | 'unmerge'
  | 'search'
  | 'request' | 'approve' | 'revoke'
  | 'invite' | 'changeRole'
  | 'readOwn'| 'eraseOwn'
  | 'config' | 'manage';

// Scope
export type Scope = 'all' | 'station' | 'assignment';

// Grant entry
export type Grant = { scope: Scope };

// Matrix types
export type ResourceMatrix = Partial<Record<Resource, Partial<Record<Action, Grant>>>>;
export type PolicyMatrix    = Record<Role, ResourceMatrix>;

