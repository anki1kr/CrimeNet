/**
 * Evidence controller.
 *
 * Controllers are plain `async` functions — no `asyncHandler` wrapper here.
 * `asyncHandler` is applied at the route level in `routes/evidence.routes.ts`,
 * which means:
 *   - Controllers stay clean and independently testable.
 *   - Any thrown error (AppError, ZodError, or unexpected) is automatically
 *     forwarded to the global error handler via `next(err)`.
 *
 * Validation: call `schema.parse(req.body)` — ZodError is thrown on failure
 * and caught by the global error handler (no manual .safeParse + if block).
 *
 * Flow:
 *  1. Validate body via Zod.
 *  2. Verify Case exists → extract policeStationId.
 *  3. Compute SHA-256 of file bytes.
 *  4. Upload to R2 (sync — user gets immediate error on failure).
 *  5. Create EvidenceFile row in Postgres (sync).
 *  6. Fire `source/created` Inngest event → pipeline runs asynchronously.
 *  7. Return 202 Accepted with evidenceFileId.
 */

import type { Request, Response } from 'express';
import { createHash, randomUUID } from 'crypto';
import { extname } from 'path';
import { inngest } from '../inngest/client.js';
import { sourceCreated } from '../inngest/types.js';
import { uploadToR2 } from '../lib/r2.js';
import { getCaseById, createEvidenceFile } from '../repositories/evidence-file.repository.js';
import { AppError } from '../types/app-error.js';
import { AppResponse } from '../types/app-response.js';
import { uploadEvidenceBodySchema } from '../validations/evidence.validation.js';
import type { EvidenceSourceType } from '../generated/prisma/enums.js';

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

/**
 * POST /api/evidence/upload
 *
 * Accepts multipart/form-data:
 *  - `file`       — the uploaded file (validated by multer before this runs)
 *  - `caseId`     — the Case this evidence belongs to
 *  - `sourceType` — EvidenceSourceType enum value
 */
export async function uploadEvidence(req: Request, res: Response): Promise<void> {
  // 1. File presence check (multer populates req.file)
  if (!req.file) {
    throw AppError.badRequest(400, 'No file uploaded. Use the field name "file".');
  }

  // 2. Validate body — .parse() throws ZodError on failure,
  //    caught by the global error handler, no try/catch needed.
  const { caseId, sourceType } = uploadEvidenceBodySchema.parse(req.body);

  // 3. Verify Case exists and extract policeStationId
  const evidenceCase = await getCaseById(caseId);
  if (!evidenceCase) {
    throw AppError.notFound(404, `Case "${caseId}" not found.`);
  }

  // 4. Compute SHA-256 of the raw bytes for deduplication / ledger anchoring
  const sha256Hash = createHash('sha256').update(req.file.buffer).digest('hex');

  // 5. Build IDs and R2 object key
  const evidenceFileId = randomUUID();
  const ext = extname(req.file.originalname).toLowerCase() || '.bin';
  const r2ObjectKey = `cases/${caseId}/evidence/${evidenceFileId}${ext}`;

  // 6. Upload to R2 — fails fast so the user gets an immediate error
  await uploadToR2(r2ObjectKey, req.file.buffer, req.file.mimetype);

  // 7. Create EvidenceFile row in Postgres
  await createEvidenceFile({
    id:           evidenceFileId,
    caseId,
    sourceType:   sourceType as EvidenceSourceType,
    r2ObjectKey,
    sha256Hash,
    uploadedById: req.session?.user?.id,
  });

  // 8. Fire Inngest event — heavy pipeline runs asynchronously
  await inngest.send(
    sourceCreated.create({
      evidenceFileId,
      caseId,
      r2ObjectKey,
      mimeType:        req.file.mimetype,
      fileName:        req.file.originalname,
      policeStationId: evidenceCase.policeStationId,
    }),
  );

  AppResponse.accepted(res, 'File received and queued for processing.', {
    evidenceFileId,
  });
}
