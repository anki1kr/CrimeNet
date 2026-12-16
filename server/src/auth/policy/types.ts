/**
 * RBAC policy - types for the action-aware permission matrix.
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
  | 'person'
  | 'map'
  | 'faceMatch'
  | 'graphWrite'
  | 'caseExport'
  | 'auditLog'
  | 'userManagement'
  | 'policeStation'
  | 'cdr'
  | 'crossCaseSearch'
  | 'money'    // money-trail tracer (P22-A)
  | 'offence'  // offence catalogue (P22-D)
  | 'accessRequest'  // X1 access request management
  | 'accessGrant'    // X1 grant management
  | 'inquiry'        // X1 preliminary inquiry
  | 'tripwire'       // X2 synthetic decoy records
  | 'dlpBudget'      // X2 download budget self-service
  | 'device'         // X2 registered device management
  | 'insider'        // X3 Insider threat program
  | 'erasure';       // court-ordered erasure: two approvers

// Actions
export type Action =
  | 'read'   | 'write'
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
  | 'config' | 'manage'
  | 'viewSensitive';

// Scope
export type Scope = 'all' | 'station' | 'assignment';

// Grant entry
export type Grant = { scope: Scope };

// Matrix types
export type ResourceMatrix = Partial<Record<Resource, Partial<Record<Action, Grant>>>>;
export type PolicyMatrix    = Record<Role, ResourceMatrix>;
