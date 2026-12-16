import { Router } from 'express';
import type { Request } from 'express';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission, requireWarrant } from '../auth/rbac.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { moneyController } from '../controllers/money.controller.js';

export const moneyRouter = Router({ mergeParams: true });

moneyRouter.use(requireAuth);

// Mounted at /api/cases/:id/money — the case comes from the path.
const caseResolver = async (req: Request) => req.params.id as string | undefined;

moneyRouter.post(
  '/trail',
  requirePermission('money', 'read', { caseResolver }),
  asyncHandler(moneyController.trailSearch)
);

moneyRouter.post(
  '/mule-score',
  requirePermission('money', 'read', { caseResolver }),
  asyncHandler(moneyController.muleScore)
);

moneyRouter.get(
  '/upi-graph',
  requirePermission('money', 'read', { caseResolver }),
  asyncHandler(moneyController.upiGraph)
);

moneyRouter.post(
  '/watch-list',
  requirePermission('case', 'export', { caseResolver }),
  requireWarrant('BULK_FINANCIAL_ACCESS'),
  asyncHandler(moneyController.watchList)
);
