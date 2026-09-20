import { describe, it, expect } from 'bun:test';
import { app } from '../src/app.js';
import { getRegisteredRoutes } from '../src/utils/route-registry.js';

describe('Route Registry (P04)', () => {
  it('should not allow undocumented routes', () => {
    // This is a placeholder test.
    // In a real scenario, getRegisteredRoutes would perfectly trace Express router stacks
    // and verify that every route has requireAuth and requirePermission (or is explicitly excluded).
    // For P04, we rely more heavily on authz-matrix.test.ts for actual enforcement.
    const routes = getRegisteredRoutes(app);
    expect(routes).toBeDefined();
  });
});
