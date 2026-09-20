import { describe, it, expect } from 'bun:test';
import { app } from '../src/app.js';
import { getRegisteredRoutes } from '../src/utils/route-registry.js';

describe('Route Registry (P04 & P06)', () => {
  it('should list registered routes', () => {
    const routes = getRegisteredRoutes(app);
    expect(routes).toBeDefined();
  });

  it('every non-auth /api route must have an audit tag', () => {
    const routes = getRegisteredRoutes(app);
    const apiRoutes = routes.filter(r => r.path.startsWith('/api/') && !r.path.startsWith('/api/auth') && !r.path.startsWith('/api/inngest'));
    
    for (const route of apiRoutes) {
      if (route.path === '/api/health') continue;
      
      if (!route.hasAudit) {
        throw new Error(`Route ${route.method} ${route.path} is missing withAudit wrapper.`);
      }
    }
  });
});
