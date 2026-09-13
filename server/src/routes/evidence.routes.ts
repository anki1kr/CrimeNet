/**
 * Evidence routes — all endpoints under `/api/evidence`.
 *
 * Pattern rules (read PATTERNS.md for the full guide):
 *  - `asyncHandler` is applied HERE, not in controllers.
 *  - Controllers are plain `async` functions — no Express boilerplate.
 *  - Middleware (requireAuth, uploadSingleFile) is applied per-route.
 *  - Validation schemas live in `src/validations/evidence.validation.ts`.
 *
 * To add a new endpoint:
 *  1. Export a plain async handler from `evidence.controller.ts`.
 *  2. Add the route below with `asyncHandler(handler)`.
 */

import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { requirePermission } from '../auth/rbac.middleware.js';
import { uploadSingleFile } from '../middleware/upload.middleware.js';
import { uploadEvidence } from '../controllers/evidence.controller.js';
import rateLimit from 'express-rate-limit';

export const evidenceRouter = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: 'Too many evidence uploads from this IP, please try again later.',
});

// All evidence endpoints require authentication
evidenceRouter.use(requireAuth);

/**
 * POST /api/evidence/upload
 * Requires `case: write` permission.
 * Uploads a file, hashes it, and fires an Inngest background job.
 */
evidenceRouter.post(
  '/upload',
  uploadLimiter,
  requirePermission('case', 'write'),
  uploadSingleFile,
  asyncHandler(uploadEvidence),
);
