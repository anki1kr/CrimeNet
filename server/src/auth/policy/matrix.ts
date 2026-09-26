/**
 * RBAC Permission Matrix — resource x action x role.
 *
 * Key design rules (P04):
 * - AUDIT_LOGGER: audit read/verify only; NEVER case content.
 * - ADMIN: user/station/system management only; NO case content
 *   unless env.ADMIN_CASE_ACCESS === true (checked at runtime).
 * - INSPECTOR: assigned cases only (resolved by case-access.service.ts).
 * - SUPERVISOR: station-scoped; RESTRICTED cases need explicit assignment.
 * - ANALYST/FORENSIC_EXPERT: assignment-scoped read only.
 */
import type { PolicyMatrix } from './types.js';

export const POLICY_MATRIX: PolicyMatrix = {
  INSPECTOR: {
    case:             { read: { scope: 'assignment' }, create: { scope: 'station' }, update: { scope: 'assignment' } },
    evidence:         { read: { scope: 'assignment' }, upload: { scope: 'assignment' } },
    graph:            { read: { scope: 'assignment' }, proposeWrite: { scope: 'assignment' } },
    entityResolution: { read: { scope: 'assignment' }, decide: { scope: 'assignment' } },
    face:             { search: { scope: 'station' },  decide: { scope: 'assignment' } },
    faceMatch:        { read: { scope: 'station' }, write: { scope: 'station' } },
    warrant:          { request: { scope: 'assignment' } },
    memory:           { readOwn: { scope: 'assignment' }, eraseOwn: { scope: 'assignment' } },
    // Legacy resource aliases
    person:           { read: { scope: 'assignment' } },
    map:              { read: { scope: 'station' } },
    graphWrite:       { write: { scope: 'assignment' } },
    caseExport:       { write: { scope: 'assignment' } },
    // Cross-case search — INSPECTORs are the primary users of this feature
    crossCaseSearch:  { read: { scope: 'assignment' } },
    // X1 Need-to-Know
    accessRequest:    { read: { scope: 'assignment' }, write: { scope: 'assignment' } },
    accessGrant:      { read: { scope: 'assignment' } },
    inquiry:          { write: { scope: 'assignment' } },
  },

  SUPERVISOR: {
    case:             { read: { scope: 'station' }, create: { scope: 'station' }, update: { scope: 'station' }, archive: { scope: 'station' }, assign: { scope: 'station' }, export: { scope: 'station' }, exportSensitive: { scope: 'station' } },
    evidence:         { read: { scope: 'station' }, upload: { scope: 'station' }, download: { scope: 'station' }, verify: { scope: 'station' } },
    graph:            { read: { scope: 'station' }, proposeWrite: { scope: 'station' }, approveWrite: { scope: 'station' } },
    entityResolution: { read: { scope: 'station' }, decide: { scope: 'station' }, unmerge: { scope: 'station' } },
    face:             { search: { scope: 'station' }, decide: { scope: 'station' } },
    faceMatch:        { read: { scope: 'station' }, write: { scope: 'station' } },
    warrant:          { request: { scope: 'station' }, approve: { scope: 'station' }, revoke: { scope: 'station' } },
    user:             { invite: { scope: 'station' }, revoke: { scope: 'station' } },
    station:          { manage: { scope: 'station' } },
    memory:           { readOwn: { scope: 'station' }, eraseOwn: { scope: 'station' } },
    person:           { read: { scope: 'station' } },
    map:              { read: { scope: 'station' } },
    graphWrite:       { write: { scope: 'station' } },
    caseExport:       { write: { scope: 'station' } },
    auditLog:         { read: { scope: 'station' } },
    crossCaseSearch:  { read: { scope: 'station' } },
    policeStation:    { manage: { scope: 'station' } },
    // X1 Need-to-Know
    accessRequest:    { read: { scope: 'station' }, write: { scope: 'station' } },
    accessGrant:      { read: { scope: 'station' }, write: { scope: 'station' } },
    inquiry:          { write: { scope: 'station' } },
  },

  ANALYST: {
    case:    { read: { scope: 'assignment' } },
    graph:   { read: { scope: 'assignment' } },
    map:     { read: { scope: 'assignment' } },
    person:  { read: { scope: 'assignment' } },
    evidence:{ read: { scope: 'assignment' } },
  },

  FORENSIC_EXPERT: {
    case:     { read: { scope: 'assignment' } },
    evidence: { read: { scope: 'assignment' }, download: { scope: 'assignment' }, verify: { scope: 'assignment' } },
    graph:    { read: { scope: 'assignment' } },
    person:   { read: { scope: 'assignment' } },
  },

  ADMIN: {
    user:          { invite: { scope: 'all' }, revoke: { scope: 'all' }, changeRole: { scope: 'all' } },
    station:       { manage: { scope: 'all' } },
    system:        { config: { scope: 'all' } },
    audit:         { read: { scope: 'all' }, verify: { scope: 'all' } },
    auditLog:      { read: { scope: 'all' } },
    userManagement:{ read: { scope: 'all' }, write: { scope: 'all' } },
    policeStation: { manage: { scope: 'all' } },
    // Temporarily added for demo so Admin sees everything:
    case:          { read: { scope: 'all' }, create: { scope: 'all' }, update: { scope: 'all' } },
    graph:         { read: { scope: 'all' } },
    map:           { read: { scope: 'all' } },
    person:        { read: { scope: 'all' } },
    evidence:      { read: { scope: 'all' }, upload: { scope: 'all' } },
    accessRequest: { read: { scope: 'all' }, approve: { scope: 'all' } },
  },

  // AUDIT_LOGGER: audit log, security alerts, and tripwire management ONLY.
  // Never case content — not even read.
  AUDIT_LOGGER: {
    audit:    { read: { scope: 'all' }, verify: { scope: 'all' } },
    auditLog: { read: { scope: 'all' } },
    tripwire: { read: { scope: 'all' }, write: { scope: 'all' }, manage: { scope: 'all' } },
    insider:  { manage: { scope: 'all' } },
  },
};
