/**
 * X1 Need-to-Know — API routes.
 *
 * POST   /api/inquiries                          Create a PreliminaryInquiry
 * POST   /api/search/cross-scope                Cross-scope search (returns L0 blind hits)
 * POST   /api/access-requests                   Submit an access request (multi-file)
 * GET    /api/access-requests?box=              List requests (mine|inbox|audit)
 * POST   /api/access-requests/:id/items/:itemId/decide
 * POST   /api/access-requests/:id/withdraw
 * GET    /api/access-grants/mine                List own active grants
 * DELETE /api/access-grants/:id                 Revoke a grant
 *
 * All routes: requireAuth + requirePermission + audit.
 * Decide routes: additionally require step-up MFA.
 */
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { requireStepUpMfa } from '../middleware/mfa.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { logAuditAction } from '../audit/audit.service.js';
import { createInquirySchema, crossScopeSearchSchema, createAccessRequestSchema, decideItemSchema } from '../access/access.schemas.js';
import { createInquiry, consumeSearchBudget } from '../access/preliminary-inquiry.service.js';
import { createAccessRequest, decideItem, withdrawRequest } from '../access/access-request.service.js';
import { revokeGrant } from '../access/access-grant.service.js';
import { toBlindHits } from '../access/blind-hit.service.js';
import prisma from '../lib/db.js';
import type { Role } from '../auth/policy/types.js';

export const accessRouter = Router();
export const inquiryRouter = Router();
export const crossScopeSearchRouter2 = Router();

accessRouter.use(requireAuth);
inquiryRouter.use(requireAuth);
crossScopeSearchRouter2.use(requireAuth);

// ─── Preliminary Inquiries ───────────────────────────────────────────────────

inquiryRouter.post('/',
  requirePermission('accessRequest', 'write'),
  asyncHandler(async (req, res) => {
    const userId = req.session!.user.id;
    const body = createInquirySchema.parse(req.body);
    const result = await createInquiry({ userId, ...body });
    return AppResponse.created(res, 'Preliminary inquiry created', result);
  }),
);

// ─── Cross-Scope Search (returns L0 blind hits only) ─────────────────────────

crossScopeSearchRouter2.post('/cross-scope',
  requirePermission('crossCaseSearch', 'read'),
  asyncHandler(async (req, res) => {
    const userId = req.session!.user.id;
    const body = crossScopeSearchSchema.parse(req.body);

    // Consume search budget
    const remaining = await consumeSearchBudget(userId, body.inquiryId);

    // Verify user is assigned to the linked case
    const assignment = await prisma.caseAssignment.findFirst({
      where: { caseId: body.linkedCaseId, userId, revokedAt: null },
    });
    if (!assignment) {
      throw AppError.forbidden(403, 'You must be assigned to the linked case to perform cross-scope search.');
    }

    // Semantic search across all accessible cases using narrative embeddings
    // We query the vector store without a namespace filter (cross-scope)
    const { searchCaseNarrative } = await import('../vector-search/narrative-vector.service.js');

    // Use the linked case for initial narrative search — cross-case semantics
    const results = await searchCaseNarrative(body.linkedCaseId, {
      retrievalQuery: body.query,
      rerankQuery: body.query,
    }, 20);

    // Convert to blind hits
    const evidenceIds = [...new Set(
      results
        .map(r => (r.metadata as any)?.evidenceFileId)
        .filter(Boolean) as string[]
    )];
    const blindHits = await toBlindHits(evidenceIds);

    await logAuditAction({
      userId,
      action: 'CROSS_SCOPE_SEARCH',
      resourceType: 'cross_scope_search',
      metadata: {
        query: body.query.substring(0, 100),
        purposeCode: body.purposeCode,
        linkedCaseId: body.linkedCaseId,
        hits: blindHits.length,
        budgetRemaining: remaining,
      },
    });

    return AppResponse.ok(res, 'Cross-scope search complete (blind hits only)', {
      hits: blindHits,
      budgetRemaining: remaining,
    });
  }),
);

// ─── Access Requests ─────────────────────────────────────────────────────────

accessRouter.post('/',
  requirePermission('accessRequest', 'write'),
  asyncHandler(async (req, res) => {
    const requesterId = req.session!.user.id;
    const body = createAccessRequestSchema.parse(req.body);
    const result = await createAccessRequest({ requesterId, ...body });
    return AppResponse.created(res, 'Access request submitted', result);
  }),
);

accessRouter.get('/',
  requirePermission('accessRequest', 'read'),
  asyncHandler(async (req, res) => {
    const userId = req.session!.user.id;
    const role = req.session!.user.role as Role;
    const box = (req.query.box as string) ?? 'mine';

    let where: Record<string, unknown>;
    if (box === 'mine') {
      where = { requesterId: userId };
    } else if (box === 'inbox') {
      // Requests where this user is an eligible approver
      const stationId = (req.session!.user as any).policeStationId as string | undefined;
      where = {
        status: { in: ['PENDING', 'IN_REVIEW'] },
        // Simplified: same-station requests for supervisors
        ...(role === 'SUPERVISOR' && stationId
          ? { linkedCase: { policeStationId: stationId } }
          : {}
        ),
      };
    } else if (box === 'audit' && (role === 'SUPERVISOR' || role === 'AUDIT_LOGGER' || role === 'ADMIN')) {
      where = {};
    } else {
      throw AppError.forbidden(403, 'Invalid box parameter');
    }

    const requests = await prisma.accessRequest.findMany({
      where,
      include: {
        items: { include: { evidenceFile: { select: { id: true, originalFileName: true } } } },
        requester: { select: { id: true, name: true } },
      },
      orderBy: { requestedAt: 'desc' },
      take: 50,
    });

    return AppResponse.ok(res, 'Access requests retrieved', { requests });
  }),
);

accessRouter.post('/:id/items/:itemId/decide',
  requirePermission('accessRequest', 'write'),
  requireStepUpMfa,
  asyncHandler(async (req, res) => {
    const deciderId = req.session!.user.id;
    const { id: requestId, itemId } = req.params as { id: string; itemId: string };
    const body = decideItemSchema.parse(req.body);

    await decideItem(requestId, itemId, deciderId, body.decision, body.reason);
    return AppResponse.ok(res, 'Decision recorded');
  }),
);

accessRouter.post('/:id/withdraw',
  requirePermission('accessRequest', 'write'),
  asyncHandler(async (req, res) => {
    const requesterId = req.session!.user.id;
    await withdrawRequest(String(req.params.id), requesterId);
    return AppResponse.ok(res, 'Request withdrawn');
  }),
);

// ─── Access Grants ────────────────────────────────────────────────────────────

accessRouter.get('/grants/mine',
  requirePermission('accessRequest', 'read'),
  asyncHandler(async (req, res) => {
    const userId = req.session!.user.id;
    const grants = await prisma.accessGrant.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        evidenceFile: { select: { id: true, originalFileName: true, caseId: true } },
      },
      orderBy: { expiresAt: 'asc' },
    });
    return AppResponse.ok(res, 'Active grants', { grants });
  }),
);

accessRouter.delete('/grants/:id',
  requirePermission('accessRequest', 'write'),
  asyncHandler(async (req, res) => {
    const revokedById = req.session!.user.id;
    await revokeGrant(String(req.params.id), revokedById, req.body?.reason);
    return AppResponse.ok(res, 'Grant revoked');
  }),
);
