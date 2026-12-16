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
    warrant:          { read: { scope: 'assignment' }, request: { scope: 'assignment' } },
    memory:           { readOwn: { scope: 'assignment' }, eraseOwn: { scope: 'assignment' } },
    // CDR analytics + tower-master import, money-trail tracer (P13 / P22-A)
    cdr:              { read: { scope: 'assignment' }, write: { scope: 'assignment' } },
    money:            { read: { scope: 'assignment' } },
    // Offence catalogue picker (reference data, P22-D)
    offence:          { read: { scope: 'all' } },
    // Station list (needed to create cases / pick a station); no write
    policeStation:    { read: { scope: 'all' } },
    // Legacy resource aliases
    // viewSensitive: investigating officer's recorded order (P22-C), assignment-scoped
    person:           { read: { scope: 'assignment' }, viewSensitive: { scope: 'assignment' } },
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
    warrant:          { read: { scope: 'station' }, request: { scope: 'station' }, approve: { scope: 'station' }, revoke: { scope: 'station' } },
    user:             { invite: { scope: 'station' }, revoke: { scope: 'station' } },
    station:          { manage: { scope: 'station' } },
    memory:           { readOwn: { scope: 'station' }, eraseOwn: { scope: 'station' } },
    cdr:              { read: { scope: 'station' }, write: { scope: 'station' } },
    money:            { read: { scope: 'station' } },
    offence:          { read: { scope: 'all' } },
    // viewSensitive: SUPERVISOR approves unmasking (P04 design 1, P22-C)
    person:           { read: { scope: 'station' }, viewSensitive: { scope: 'station' } },
    map:              { read: { scope: 'station' } },
    graphWrite:       { write: { scope: 'station' } },
    caseExport:       { write: { scope: 'station' } },
    auditLog:         { read: { scope: 'station' } },
    crossCaseSearch:  { read: { scope: 'station' } },
    policeStation:    { read: { scope: 'all' }, manage: { scope: 'station' } },
    // X1 Need-to-Know
    accessRequest:    { read: { scope: 'station' }, write: { scope: 'station' } },
    accessGrant:      { read: { scope: 'station' }, write: { scope: 'station' } },
    inquiry:          { write: { scope: 'station' } },
    // One of the two approvals of a court erasure; the case is checked in the service.
    erasure:          { approve: { scope: 'station' } },
  },

  // ANALYST: read-only analytics on granted cases (P04 design 1).
  ANALYST: {
    case:    { read: { scope: 'assignment' } },
    graph:   { read: { scope: 'assignment' } },
    map:     { read: { scope: 'assignment' } },
    person:  { read: { scope: 'assignment' } },
    evidence:{ read: { scope: 'assignment' } },
    cdr:     { read: { scope: 'assignment' } },
    money:   { read: { scope: 'assignment' } },
    offence: { read: { scope: 'all' } },
    policeStation: { read: { scope: 'all' } },
  },

  FORENSIC_EXPERT: {
    case:     { read: { scope: 'assignment' } },
    evidence: { read: { scope: 'assignment' }, download: { scope: 'assignment' }, verify: { scope: 'assignment' } },
    graph:    { read: { scope: 'assignment' } },
    person:   { read: { scope: 'assignment' } },
    offence:  { read: { scope: 'all' } },
    policeStation: { read: { scope: 'all' } },
  },

  // ADMIN: users / stations / config only. Case content only through
  // ADMIN_CASE_ACCESS=true, enforced in case-access.service.ts — never here.
  ADMIN: {
    user:          { invite: { scope: 'all' }, revoke: { scope: 'all' }, changeRole: { scope: 'all' } },
    station:       { manage: { scope: 'all' } },
    system:        { config: { scope: 'all' } },
    audit:         { read: { scope: 'all' }, verify: { scope: 'all' } },
    auditLog:      { read: { scope: 'all' } },
    userManagement:{ read: { scope: 'all' }, write: { scope: 'all' } },
    policeStation: { read: { scope: 'all' }, write: { scope: 'all' }, manage: { scope: 'all' } },
    offence:       { read: { scope: 'all' } },
    erasure:       { approve: { scope: 'all' } },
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
