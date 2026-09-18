# RBAC Policy (Role-Based Access Control)

CrimeNet implements a strict, centralized capability matrix modeled in `server/src/auth/rbac.policy.ts`. This acts as the single source of truth for both backend enforcement (API gates) and frontend routing (UI visibility).

## Roles
The system provisions three specific roles (mapped in the `Role` Prisma enum):
- **INSPECTOR**: Field officers and case investigators. Highly constrained.
- **ADMIN**: Systems administrators with global read/write across non-audit resources.
- **AUDIT_LOGGER**: A zero-trust compliance role with read-only access limited strictly to the `auditLog` resource.

## Scopes
Permissions are granted across two scopes:
- **`all`**: Global access (e.g., ADMIN can read cases from all stations).
- **`scoped`**: Station-bound access. When an INSPECTOR has a `scoped` capability, the `requirePermission` middleware explicitly enforces that the target resource belongs to the `policeStationId` attached to the user's session.

## Enforcement Lifecycle
1. **API Layer**: `requirePermission('resource', 'action')` intercepts the request. It extracts `req.params.caseId`, `req.body.caseId`, or `req.query.caseId` to determine the resource boundary.
2. **Station Binding**: If the user has `scoped` access, the middleware validates that the `caseId` correlates directly to the user's `policeStationId`.
3. **Escalation**: Highly sensitive operations (like `FACE_MATCH_QUERY` or `ENTITY_RESOLUTION`) require a valid hash-chain-backed Warrant. The `requireWarrantAccess()` middleware dynamically steps in to ensure a cryptographically signed warrant exists on the ledger for the requested case before proceeding.
4. **Audit**: Every action passing the RBAC gate is asynchronously recorded to the immutable `auditLog`.

