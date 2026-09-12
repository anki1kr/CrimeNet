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
import { uploadSingleFile } from '../middleware/upload.middleware.js';
import { uploadEvidence } from '../controllers/evidence.controller.js';

const evidenceRouter = Router();

/**
 * POST /api/evidence/upload
 *
 * Upload a single evidence file (PDF, JPEG, PNG, DOCX, DOC).
 * Requires an active session.
 * Returns 202 Accepted; processing continues asynchronously via Inngest.
 */
evidenceRouter.post('/upload', requireAuth, uploadSingleFile, asyncHandler(uploadEvidence));

export { evidenceRouter };
