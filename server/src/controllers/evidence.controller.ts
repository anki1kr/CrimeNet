/**
 * Evidence controller — handles evidence file upload requests.
 *
 * Flow:
 *  1. Validate request body (caseId, sourceType).
 *  2. Verify the Case exists and extract policeStationId.
 *  3. Compute SHA-256 hash of the file bytes.
 *  4. Build a deterministic R2 object key.
 *  5. Upload to R2 (sync — user gets immediate error on failure).
 *  6. Create EvidenceFile row in Postgres (sync).
 *  7. Fire `source/created` Inngest event (async pipeline begins).
 *  8. Return 202 Accepted with the evidenceFileId.
 *
 * The heavy work (chunking, embedding, Pinecone indexing) happens inside
 * the Inngest function and is completely decoupled from this response.
 */

import type { Request, Response, NextFunction } from 'express';
import { createHash, randomUUID } from 'crypto';
import { z } from 'zod';
import { extname } from 'path';
import { inngest } from '../inngest/client.js';
import { sourceCreated } from '../inngest/types.js';
import { uploadToR2 } from '../lib/r2.js';
import { createEvidenceFile } from '../repositories/evidence-file.repository.js';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { asyncHandler } from '../utils/async-handler.js';
import prisma from '../lib/db.js';
import type { EvidenceSourceType } from '../generated/prisma/enums.js';

// ---------------------------------------------------------------------------
// Request validation schema
// ---------------------------------------------------------------------------

const uploadBodySchema = z.object({
  caseId:     z.string().min(1, 'caseId is required'),
  sourceType: z.enum([
    'FIR', 'CDR', 'BANK_STATEMENT', 'SURVEILLANCE',
    'SOCIAL_MEDIA', 'CRIMINAL_DB', 'PHOTO',
  ]),
});

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/**
 * POST /api/evidence/upload
 *
 * Accepts a multipart/form-data request with:
 *  - `file`       — the uploaded file (handled by multer before this runs)
 *  - `caseId`     — the Case this evidence belongs to
 *  - `sourceType` — EvidenceSourceType enum value
 */
export const uploadEvidence = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    // 1. File presence check (multer populates req.file)
    if (!req.file) {
      throw AppError.badRequest(400, 'No file uploaded. Use field name "file".');
    }

    // 2. Validate body
    const body = uploadBodySchema.safeParse(req.body);
    if (!body.success) {
      throw AppError.badRequest(400, 'Invalid request body', body.error.flatten().fieldErrors);
    }
    const { caseId, sourceType } = body.data;

    // 3. Verify Case exists and get policeStationId
    const evidenceCase = await prisma.case.findUnique({
      where:  { id: caseId },
      select: { id: true, policeStationId: true },
    });
    if (!evidenceCase) {
      throw AppError.notFound(404, `Case "${caseId}" not found.`);
    }

    // 4. Compute SHA-256
    const sha256Hash = createHash('sha256').update(req.file.buffer).digest('hex');

    // 5. Build IDs and R2 key
    const evidenceFileId = randomUUID();
    const ext = extname(req.file.originalname).toLowerCase() || '.bin';
    const r2ObjectKey = `cases/${caseId}/evidence/${evidenceFileId}${ext}`;

    // 6. Upload to R2 (fast-fail — error surfaces immediately to client)
    await uploadToR2(r2ObjectKey, req.file.buffer, req.file.mimetype);

    // 7. Create EvidenceFile in Postgres
    await createEvidenceFile({
      id: evidenceFileId,
      caseId,
      sourceType: sourceType as EvidenceSourceType,
      r2ObjectKey,
      sha256Hash,
      uploadedById: req.session?.user?.id,
    });

    // 8. Fire Inngest event — pipeline runs asynchronously
    await inngest.send(
      sourceCreated.create({
        evidenceFileId,
        caseId,
        r2ObjectKey,
        mimeType:       req.file.mimetype,
        fileName:       req.file.originalname,
        policeStationId: evidenceCase.policeStationId,
      }),
    );

    AppResponse.accepted(res, 'File received and queued for processing.', {
      evidenceFileId,
    });
  },
);
