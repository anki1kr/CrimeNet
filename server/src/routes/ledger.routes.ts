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

// GET /api/ledger/tx-history — paginated, never a full-table scan
ledgerRouter.get('/tx-history',
  withAudit('READ', 'ledger'),
  requirePermission('audit', 'verify'),
  asyncHandler(async (req, res) => {
    const page = typeof req.query.page === 'string' ? req.query.page : '1';
    const limit = typeof req.query.limit === 'string' ? req.query.limit : '50';
    const params = new URLSearchParams({ page, limit });
    const response = await fetch(`${LEDGER_URL}/anchor/tx-history?${params}`, {
      headers: serviceHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch ledger tx history');
    const data = await response.json();
    AppResponse.ok(res, 'Ledger transactions fetched.', data);
  }),
);

// GET /api/ledger/proof/:id — Merkle inclusion proof for a ledger entry
ledgerRouter.get('/proof/:id',
  withAudit('READ', 'ledger'),
  requirePermission('evidence', 'verify'),
  asyncHandler(async (req, res) => {
    const response = await fetch(`${LEDGER_URL}/anchor/proof/${req.params.id as string}`, {
      headers: serviceHeaders(),
    });
    if (response.status === 404) {
      AppResponse.ok(res, 'No ledger entry found for this ID.', null);
      return;
    }
    if (!response.ok) throw new Error('Failed to fetch ledger proof');
    const data = await response.json();
    AppResponse.ok(res, 'Ledger proof fetched.', data);
  }),
);

// GET /api/ledger/verify-chain?fromSeq=&toSeq= — incremental verification
ledgerRouter.get('/verify-chain',
  withAudit('READ', 'ledger'),
  requirePermission('audit', 'verify'),
  asyncHandler(async (req, res) => {
    const fromSeq = typeof req.query.fromSeq === 'string' ? req.query.fromSeq : '1';
    const toSeq = typeof req.query.toSeq === 'string' ? req.query.toSeq : String(parseInt(fromSeq) + 999);
    const params = new URLSearchParams({ fromSeq, toSeq });
    const response = await fetch(`${LEDGER_URL}/anchor/verify-chain?${params}`, {
      headers: serviceHeaders(),
    });
    if (!response.ok) throw new Error('Failed to verify chain');
    const data = await response.json();
    AppResponse.ok(res, 'Chain verification complete.', data);
  }),
);

// POST /api/ledger/verify-hash — verify a payload hash against the ledger
ledgerRouter.post('/verify-hash',
  withAudit('READ', 'ledger'),
  requirePermission('evidence', 'verify'),
  asyncHandler(async (req, res) => {
    const { resourceType, resourceId, payloadHash } = req.body as Record<string, string>;
    // Fetch proof from ledger service then verify against entry
    const params = new URLSearchParams({ ...(resourceId ? { resourceId } : {}) });
    const response = await fetch(`${LEDGER_URL}/anchor/proof/${resourceId}?${params}`, {
      headers: serviceHeaders(),
    });
    if (!response.ok) {
      AppResponse.ok(res, 'Verification complete.', { verified: false, reason: 'No ledger entry found' });
      return;
    }
    const proof = await response.json() as any;
    const verified = proof?.entry?.payloadHash === payloadHash && proof?.entry?.resourceType === resourceType;
    AppResponse.ok(res, 'Verification complete.', {
      verified,
      entryHash: proof?.entry?.entryHash,
      seq: proof?.entry?.seq,
    });
  }),
);