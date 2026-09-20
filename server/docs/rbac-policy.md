# CrimeNet Authorization (v2)

This document outlines the action-aware RBAC and case access policy enforced throughout the CrimeNet application.

## Roles and Privileges

The `POLICY_MATRIX` (see `src/auth/policy/matrix.ts`) defines system-wide privileges based on the user's role:

- **ADMIN**: Can manage users, stations, and configurations. By default, **ADMIN CANNOT read or write case content**. To grant an admin break-glass access to case content, set `ADMIN_CASE_ACCESS=true` in `.env`.
- **AUDIT_LOGGER**: Can only write audit logs. Denied all case access.
- **SUPERVISOR**: Can read and write all cases within their assigned `policeStationId`, except for RESTRICTED cases.
- **INSPECTOR**: Can only read and write cases explicitly assigned to them via `CaseAssignment`.
- **ANALYST**: Same as INSPECTOR; requires a `CaseAssignment`.
- **FORENSIC_EXPERT**: Same as INSPECTOR; requires a `CaseAssignment`.

## Case Classifications

Cases can be classified as:
- `ROUTINE`: Normal access rules apply.
- `SENSITIVE`: Normal access rules apply, but typically involves elevated auditing.
- `RESTRICTED`: Supervisors lose default station-wide access. Requires an explicit `CaseAssignment` for *everyone*.

## Access Resolution (`requireCaseAccess`)

Every route that touches case data or evidence must use `requirePermission(resource, action, { caseResolver })`.

The resolver extracts the `caseId` from the route target, and `requireCaseAccess` verifies:
1. **System Roles**: `AUDIT_LOGGER` is blocked. `ADMIN` is blocked unless `ADMIN_CASE_ACCESS=true`.
2. **Assignments**: Checks `CaseAssignment` for the user and case. If present, access is granted.
3. **Supervisor Fallback**: If no assignment exists, `SUPERVISOR` roles check if the case belongs to their `policeStationId`. Denied if the case is `RESTRICTED`.
4. **Break Glass**: If all else fails, checks `BreakGlassGrant`. If valid, access is granted and a `BREAK_GLASS` audit event is logged.

## Route Protection

Instead of relying on the client's `req.body.caseId`, the middleware now resolves the case ID from the database using the target entity's ID (e.g., finding the `caseId` of a `Person` before allowing an update). This prevents ID spoofing and guarantees that case access rules are strictly applied to the resource being modified.