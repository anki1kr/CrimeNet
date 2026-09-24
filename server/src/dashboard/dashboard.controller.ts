import { Request, Response } from 'express';
import { asyncHandler } from '../middleware/async-handler.js';
import { AppResponse } from '../types/app-response.js';
import { DashboardService } from './dashboard.service.js';
import { dashboardScopeSchema } from './dashboard.schemas.js';
import { logAuditAction } from '../audit/audit.service.js';
import { AuditAction, ActorType, Outcome } from '../generated/prisma/client.js';

export const getDashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const scope = dashboardScopeSchema.parse(req.query.scope);
  const userId = req.user!.id;
  const role = req.user!.role;

  const summary = await DashboardService.getSummary(userId, role, scope as 'me' | 'station' | 'org');

  // Audited as a read
  await logAuditAction({
    actorType: ActorType.USER,
    userId: userId,
    action: AuditAction.READ,
    outcome: Outcome.SUCCESS,
    requestId: req.id,
    sessionId: req.session?.id,
    userAgent: req.get('user-agent'),
    resourceType: 'dashboard',
    resourceId: 'summary',
    metadata: { scope, role }
  });

  return AppResponse.ok(res, summary);
});
