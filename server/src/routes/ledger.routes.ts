import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { env } from '../env.js';

export const ledgerRouter = Router();

ledgerRouter.use(requireAuth);

const LEDGER_URL = env.LEDGER_SERVICE_URL;

// GET /api/ledger/tx-history — requires audit:verify (SUPERVISOR or higher)
ledgerRouter.get(
  '/tx-history',
  requirePermission('audit', 'verify'),
  asyncHandler(async (_req, res) => {
    const response = await fetch(`${LEDGER_URL}/tx-history`, {
      headers: { 'x-internal-service-key': env.INTERNAL_SERVICE_KEY },
    });
    if (!response.ok) throw new Error('Failed to fetch ledger tx history');
    const data = await response.json();
    AppResponse.ok(res, 'Ledger transactions fetched.', data);
  }),
);

// POST /api/ledger/verify-hash — requires evidence:verify
ledgerRouter.post(
  '/verify-hash',
  requirePermission('evidence', 'verify'),
  asyncHandler(async (req, res) => {
    const { resourceType, resourceId, hash } = req.body;
    const response = await fetch(`${LEDGER_URL}/verify-hash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-internal-service-key': env.INTERNAL_SERVICE_KEY },
      body: JSON.stringify({ resourceType, resourceId, hash }),
    });
    const data = await response.json();
    AppResponse.ok(res, 'Verification complete.', data);
  }),
);
