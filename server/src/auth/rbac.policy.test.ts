import { describe, it, expect } from 'bun:test';
import { hasAccess, RBAC_POLICY, Role, type Resource } from './rbac.policy.js';

describe('RBAC Policy', () => {
    it('grants access according to RBAC_POLICY definitions', () => {
        // Automatically check all explicit grants in the policy matrix
        for (const [roleStr, capabilities] of Object.entries(RBAC_POLICY)) {
            const role = roleStr as Role;
            for (const [resourceStr, scopes] of Object.entries(capabilities)) {
                const resource = resourceStr as Resource;
                if (scopes && scopes.length > 0) {
                    expect(hasAccess(role, resource)).toBeTrue();
                }
            }
        }
    });

    it('denies access to resources not explicitly granted', () => {
        // INSPECTOR should not have access to userManagement or auditLog
        expect(hasAccess(Role.INSPECTOR, 'userManagement')).toBeFalse();
        expect(hasAccess(Role.INSPECTOR, 'auditLog')).toBeFalse();

        // AUDIT_LOGGER should not have access to faceMatch, userManagement, or entityResolution
        expect(hasAccess(Role.AUDIT_LOGGER, 'faceMatch')).toBeFalse();
        expect(hasAccess(Role.AUDIT_LOGGER, 'userManagement')).toBeFalse();
        expect(hasAccess(Role.AUDIT_LOGGER, 'entityResolution')).toBeFalse();
    });
});
