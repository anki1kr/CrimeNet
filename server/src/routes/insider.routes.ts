import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppResponse } from '../types/app-response.js';
import { AppError } from '../types/app-error.js';
import { JmlService } from '../insider/jml.service.js';
import type { PersonnelEventPayload } from '../insider/jml.service.js';
import prisma from '../lib/db.js';
import { logAuditAction } from '../audit/audit.service.js';

export const insiderRouter = Router();

// Webhook from HR/Admin system
insiderRouter.post(
  '/admin/personnel-events',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-signature'] as string;
    if (!signature) {
      throw AppError.unauthorized(401, 'Missing signature');
    }

    const rawBody = JSON.stringify(req.body);
    if (!JmlService.verifyWebhookSignature(rawBody, signature)) {
      throw AppError.unauthorized(401, 'Invalid signature');
    }

    const payload = req.body as PersonnelEventPayload;
    await JmlService.processPersonnelEvent(payload);

    return AppResponse.ok(res, 'OK', { success: true });
  })
);

// User acknowledging monitoring notice
insiderRouter.post(
  '/acknowledge-notice',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = (req as any).user!.id;
    await prisma.user.update({
      where: { id: userId },
      data: { monitoringNoticeAckAt: new Date() },
    });
    return AppResponse.ok(res, 'OK', { success: true });
  })
);

// U6 API - Audit Cell Only
insiderRouter.get(
  '/heatmap',
  requireAuth,
  requirePermission('insider', 'manage'),
  asyncHandler(async (req, res) => {
    const scores = await prisma.userRiskScore.findMany({
      orderBy: { computedAt: 'desc' },
      take: 100, // naive latest
    });

    await logAuditAction({
      userId: (req as any).user!.id,
      action: 'SYSTEM_CONFIG_CHANGE' as any,
      resourceType: 'insider' as any,
      resourceId: 'heatmap',
      metadata: { details: 'Viewed insider risk heatmap' },
    });

    return AppResponse.ok(res, 'OK', { data: scores });
  })
);

insiderRouter.get(
  '/alerts',
  requireAuth,
  requirePermission('insider', 'manage'),
  asyncHandler(async (req, res) => {
    // For now returning mock alerts or active insider cases
    const cases = await prisma.insiderCase.findMany({
      where: { status: 'OPEN' },
    });
    return AppResponse.ok(res, 'OK', { data: cases });
  })
);
