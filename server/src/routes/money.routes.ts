import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission, requireWarrant } from '../auth/rbac.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { moneyController } from '../controllers/money.controller.js';

export const moneyRouter = Router({ mergeParams: true });

moneyRouter.use(requireAuth);

moneyRouter.post(
  '/trail',
  requirePermission('money', 'read'),
  asyncHandler(moneyController.trailSearch)
);

moneyRouter.post(
  '/mule-score',
  requirePermission('money', 'read'),
  asyncHandler(moneyController.muleScore)
);

moneyRouter.get(
  '/upi-graph',
  requirePermission('money', 'read'),
  asyncHandler(moneyController.upiGraph)
);

moneyRouter.post(
  '/watch-list',
  requirePermission('case', 'export'),
  requireWarrant('BULK_FINANCIAL_ACCESS'),
  asyncHandler(moneyController.watchList)
);
