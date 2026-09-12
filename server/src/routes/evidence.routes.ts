/**
 * Evidence routes — all routes under `/api/evidence`.
 *
 * Add new evidence-related endpoints here. Controllers live in
 * `src/controllers/evidence.controller.ts`.
 */

import { Router } from 'express';
import { requireAuth } from '../middleware/require-auth.middleware.js';
import { uploadSingleFile } from '../middleware/upload.middleware.js';
import { uploadEvidence } from '../controllers/evidence.controller.js';

const evidenceRouter = Router();

/**
 * POST /api/evidence/upload
 *
 * Upload a single evidence file (PDF, JPEG, PNG, DOCX, DOC).
 * Requires an active session.
 * Returns 202 Accepted immediately; the processing pipeline
 * (chunking → embedding → Pinecone indexing) runs asynchronously via Inngest.
 */
evidenceRouter.post('/upload', requireAuth, uploadSingleFile, uploadEvidence);

export { evidenceRouter };
