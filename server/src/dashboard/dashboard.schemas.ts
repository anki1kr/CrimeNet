import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
extendZodWithOpenApi(z);

export const dashboardScopeSchema = z.enum(['me', 'station', 'org']).default('me');

export const inspectorSummarySchema = z.object({
  role: z.literal('INSPECTOR'),
  openCases: z.array(z.object({
    id: z.string(),
    title: z.string(),
    evidenceReadiness: z.number().min(0).max(100),
    updatedAt: z.date()
  })),
  evidencePipeline: z.object({
    processing: z.number(),
    failed: z.number(),
    needsReview: z.number()
  }),
  accessRequests: z.array(z.object({
    id: z.string(),
    resourceId: z.string(),
    status: z.string(),
    expiresAt: z.date().optional()
  })),
  reviewTasks: z.object({
    entityResolution: z.number(),
    faceCandidates: z.number()
  }),
  groupNotices: z.array(z.object({
    id: z.string(),
    message: z.string(),
    timestamp: z.date()
  })),
  recentActivity: z.array(z.object({
    id: z.string(),
    action: z.string(),
    timestamp: z.date()
  })),
  lastUpdated: z.date()
});

export const supervisorSummarySchema = z.object({
  role: z.literal('SUPERVISOR'),
  approvalsQueue: z.array(z.object({
    id: z.string(),
    type: z.string(),
    requester: z.object({
      id: z.string(),
      name: z.string(),
      role: z.string(),
      station: z.string().optional(),
      activeGrants: z.number()
    }),
    slaDeadline: z.date(),
    urgency: z.enum(['ROUTINE', 'URGENT', 'CRITICAL'])
  })),
  teamCaseload: z.object({
    active: z.number(),
    stalled: z.number(),
    avgAgeDays: z.number()
  }),
  exportsAwaiting: z.number(),
  warrantsAwaiting: z.number(),
  recentIncidents: z.array(z.object({
    id: z.string(),
    title: z.string(),
    lat: z.number(),
    lng: z.number()
  })),
  approvalQuality: z.object({
    score: z.number(),
    trend: z.number()
  }),
  lastUpdated: z.date()
});

export const auditSummarySchema = z.object({
  role: z.literal('AUDIT_LOGGER'),
  securityPosture: z.object({
    auditChainIntact: z.boolean(),
    lastVerified: z.date(),
    lastExternalCheckpoint: z.date()
  }),
  alertsBySeverity: z.object({
    critical: z.number(),
    high: z.number(),
    medium: z.number(),
    low: z.number()
  }),
  tripwireHits: z.number(),
  reviewQueueCompletion: z.number(),
  breakGlassUses: z.number(),
  lastUpdated: z.date()
});

export const adminSummarySchema = z.object({
  role: z.literal('ADMIN'),
  users: z.object({
    total: z.number(),
    activeToday: z.number()
  }),
  invites: z.object({
    pending: z.number(),
    expiringSoon: z.number()
  }),
  mfaAdoption: z.number(), // percentage
  systemHealth: z.object({
    queueDepth: z.number(),
    providerStatus: z.enum(['HEALTHY', 'DEGRADED', 'DOWN']),
    vectorDrift: z.number(),
    graphDrift: z.number()
  }),
  backupStatus: z.object({
    lastBackup: z.date(),
    lastRestoreDrill: z.date(),
    status: z.enum(['SUCCESS', 'FAILED', 'PENDING'])
  }),
  lastUpdated: z.date()
});

export const dashboardSummaryResponseSchema = z.discriminatedUnion('role', [
  inspectorSummarySchema,
  supervisorSummarySchema,
  auditSummarySchema,
  adminSummarySchema
]);
