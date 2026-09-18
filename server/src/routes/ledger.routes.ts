import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { env } from '../env.js';

export const ledgerRouter = Router();

ledgerRouter.use(requireAuth);

// Mock ledger proxy for UI Explorer
const LEDGER_URL = 'http://127.0.0.1:3002';

ledgerRouter.get(
  '/tx-history',
  asyncHandler(async (req, res) => {
    const response = await fetch(`${LEDGER_URL}/tx-history`, {
      headers: { 'x-internal-service-key': env.INTERNAL_SERVICE_KEY }
    });
    if (!response.ok) {
      throw new Error('Failed to fetch ledger tx history');
    }
    const data = await response.json();
    AppResponse.ok(res, 'Ledger transactions fetched.', data);
  })
);

ledgerRouter.post(
  '/verify-hash',
  asyncHandler(async (req, res) => {
    const { resourceType, resourceId, hash } = req.body;
    const response = await fetch(`${LEDGER_URL}/verify-hash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-internal-service-key': env.INTERNAL_SERVICE_KEY },
      body: JSON.stringify({ resourceType, resourceId, hash }),
    });
    const data = await response.json();
    AppResponse.ok(res, 'Verification complete.', data);
  })
);
