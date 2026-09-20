import { withAudit } from '../middleware/audit.middleware.js';
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { AppResponse } from '../types/app-response.js';
import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

export const ledgerRouter = Router();

ledgerRouter.use(requireAuth);

const LEDGER_URL = env.LEDGER_SERVICE_URL;

// GET /api/ledger/tx-history — requires audit:verify (SUPERVISOR or higher)
ledgerRouter.get('/tx-history',
  withAudit('READ', 'ledger'),requirePermission('audit', 'verify'),
  asyncHandler(async (_req, res) => {
    const response = await fetch(`${LEDGER_URL}/tx-history`, {
      headers: serviceHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch ledger tx history');
    const data = await response.json();
    AppResponse.ok(res, 'Ledger transactions fetched.', data);
  }),
);

// POST /api/ledger/verify-hash — requires evidence:verify
ledgerRouter.post('/verify-hash',
  withAudit('READ', 'ledger'),requirePermission('evidence', 'verify'),
  asyncHandler(async (req, res) => {
    const { resourceType, resourceId, hash } = req.body;
    const response = await fetch(`${LEDGER_URL}/verify-hash`, {
      method: 'POST',
      headers: serviceHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ resourceType, resourceId, hash }),
    });
    const data = await response.json();
    AppResponse.ok(res, 'Verification complete.', data);
  }),
);
