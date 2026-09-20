import { withAudit } from '../middleware/audit.middleware.js';
﻿/**
 * Evidence routes — all endpoints under /api/evidence.
 * P04: evidence:upload permission + case-level access check.
 */
import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission, requireWarrant } from '../auth/rbac.middleware.js';
import { uploadSingleFile } from '../middleware/upload.middleware.js';
import { uploadEvidence } from '../controllers/evidence.controller.js';
import rateLimit from 'express-rate-limit';

export const evidenceRouter = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: 'Too many evidence uploads from this IP, please try again later.',
});

evidenceRouter.use(requireAuth);

/**
 * POST /api/evidence/upload
 * evidence:upload permission; caseId from body drives case-access check.
 * Warrant is also checked (faceMatch/entityResolution/bulkFinancial warrant gate
 * is now on those specific routes — evidence upload uses its own resource gate).
 */
evidenceRouter.post('/upload',
  withAudit('EVIDENCE_UPLOAD', 'evidence'),uploadLimiter,
  requirePermission('evidence', 'upload', {
    caseResolver: (req) => Promise.resolve(
      typeof req.body?.caseId === 'string' ? req.body.caseId : undefined
    ),
  }),
  uploadSingleFile,
  asyncHandler(uploadEvidence),
);
