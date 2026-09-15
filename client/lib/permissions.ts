// TODO(gap): source this from the backend via the OpenAPI pipeline rather than duplicating it here.

export const Role = {
  INSPECTOR: 'INSPECTOR',
  ADMIN: 'ADMIN',
  AUDIT_LOGGER: 'AUDIT_LOGGER',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export type Action = 'read' | 'write';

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
  | 'policeStation';

export type Scope = 'all' | 'scoped';

export type ResourceCapabilities = Partial<Record<Resource, Scope[]>>;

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
  },
  AUDIT_LOGGER: {
    case: ['all'],
    person: ['all'],
    graph: ['all'],
    map: ['all'],
    auditLog: ['all'],
  },
};

export function hasAccess(role: Role, resource: Resource): boolean {
  const caps = RBAC_POLICY[role];
  return Boolean(caps[resource]?.length);
}
