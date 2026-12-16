import type { Request, Response } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { AppResponse } from '../types/app-response.js';
import { DashboardService } from './dashboard.service.js';
import { dashboardScopeSchema } from './dashboard.schemas.js';
import { audit } from '../audit/audit.service.js';
import { AuditAction, ActorType, Outcome } from '../generated/prisma/client.js';

export const getDashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const scope = dashboardScopeSchema.parse(req.query.scope);
  const userId = req.session!.user.id as string;
  const role = (req.session!.user.role as string) || 'INSPECTOR';

  const summary = await DashboardService.getSummary(userId, role, scope as 'me' | 'station' | 'org');

  // Audited as a read
  await audit.record({
    actorType: ActorType.USER,
    userId: userId,
    action: AuditAction.READ,
    outcome: Outcome.SUCCESS,
    resourceType: 'dashboard',
    resourceId: 'summary',
    metadata: { scope, role }
  });

  return AppResponse.ok(res, 'Dashboard summary retrieved', summary);
});
