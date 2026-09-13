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
    const response = await fetch(`${LEDGER_URL}/tx-history`);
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceType, resourceId, hash }),
    });
    const data = await response.json();
    AppResponse.ok(res, 'Verification complete.', data);
  })
);
