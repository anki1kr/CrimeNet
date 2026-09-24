import { dashboardScopeSchema, dashboardSummaryResponseSchema } from '../dashboard/dashboard.schemas.js';
import './setup.js';
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { 
  caseSchema, 
  createCaseBodySchema, 
  updateCaseBodySchema 
} from '../validations/case.validation.js';
import { 
  uploadEvidenceBodySchema 
} from '../validations/evidence.validation.js';
import { 
  createInvitedUserBodySchema 
} from '../validations/invited-user.validation.js';
import { 
  policeStationSchema, 
  createPoliceStationBodySchema, 
  updatePoliceStationBodySchema 
} from '../validations/police-station.validation.js';

export const registry = new OpenAPIRegistry();

// Register Schemas
registry.register('Case', caseSchema);
registry.register('CreateCaseBody', createCaseBodySchema);
registry.register('UpdateCaseBody', updateCaseBodySchema);

registry.register('UploadEvidenceBody', uploadEvidenceBodySchema);

registry.register('CreateInvitedUserBody', createInvitedUserBodySchema);

registry.register('PoliceStation', policeStationSchema);
registry.register('CreatePoliceStationBody', createPoliceStationBodySchema);
registry.register('UpdatePoliceStationBody', updatePoliceStationBodySchema);

// Define API Paths (we can just define a few core ones to seed the openapi.json, like Case Export as explicitly asked)
registry.registerPath({
  method: 'post',
  path: '/api/cases/{caseId}/export',
  description: 'Export a case to a JSON package',
  request: {
    params: z.object({
      caseId: z.string().cuid(),
    }),
  },
  responses: {
    201: {
      description: 'Case export initialized.',
      content: {
        'application/json': {
          schema: z.object({
            message: z.string(),
            data: z.object({
              id: z.string(),
              caseId: z.string(),
              exportedById: z.string(),
              createdAt: z.string()
            }).passthrough()
          })
        }
      }
    }
  }
});

// Auto-appended paths for P23

registry.registerPath({
  method: 'get',
  path: '/api/me/permissions',
  responses: { 200: { description: 'Permissions', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/cases',
  request: { query: z.object({ page: z.string().optional(), limit: z.string().optional(), q: z.string().optional(), status: z.string().optional(), classification: z.string().optional() }) },
  responses: { 200: { description: 'Cases list', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/cases/{caseId}',
  request: { params: z.object({ caseId: z.string() }) },
  responses: { 200: { description: 'Case detail', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'post',
  path: '/api/evidence',
  request: { body: { content: { 'multipart/form-data': { schema: z.any() } } } },
  responses: { 201: { description: 'Evidence uploaded', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/evidence/{id}/timeline',
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Timeline', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/persons',
  request: { query: z.object({ q: z.string().optional(), page: z.string().optional() }) },
  responses: { 200: { description: 'Persons list', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/persons/{id}',
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Person detail', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/graph/case/{caseId}',
  request: { params: z.object({ caseId: z.string() }) },
  responses: { 200: { description: 'Graph', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/ledger/tx-history',
  request: { query: z.object({ page: z.string().optional(), limit: z.string().optional() }) },
  responses: { 200: { description: 'Tx history', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/entity-resolution/candidates',
  request: { query: z.object({ caseId: z.string().optional(), status: z.string().optional() }) },
  responses: { 200: { description: 'Candidates', content: { 'application/json': { schema: z.any() } } } }
});

registry.registerPath({
  method: 'get',
  path: '/api/map/zones',
  request: { query: z.object({ offenseType: z.string().optional(), band: z.string().optional(), windowDays: z.string().optional() }) },
  responses: { 200: { description: 'Map zones', content: { 'application/json': { schema: z.any() } } } }
});

registry.register('DashboardSummary', dashboardSummaryResponseSchema);
registry.registerPath({
  method: 'get',
  path: '/api/dashboard/summary',
  request: { query: z.object({ scope: dashboardScopeSchema }) },
  responses: { 200: { description: 'Dashboard summary', content: { 'application/json': { schema: dashboardSummaryResponseSchema } } } }
});

const auditStatsSchema = z.object({
  chainIntegrity: z.object({
    verifiedThroughSeq: z.number(),
    lastVerificationTime: z.string(),
    lastExternalCheckpoint: z.string()
  }),
  eventsPerHour: z.array(z.object({ hour: z.string(), count: z.number() })),
  outcomes: z.object({ allowed: z.number(), denied: z.number() }),
  alerts: z.object({ critical: z.number(), high: z.number(), medium: z.number(), low: z.number() }),
  counters: z.object({ tripwireHits: z.number(), breakGlass: z.number() }),
  topAccessedCases: z.array(z.any()),
  topActors: z.array(z.any())
});

registry.register('AuditStats', auditStatsSchema);
registry.registerPath({
  method: 'get',
  path: '/api/audit/stats',
  responses: { 200: { description: 'Audit stats', content: { 'application/json': { schema: z.object({ message: z.string(), data: auditStatsSchema }) } } } }
});
