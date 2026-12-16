/**
 * The bytes handed out as a download of an evidence file. A picture is delivered only with the
 * invisible mark in it. Other file types cannot carry the mark and go out as the original, and
 * say so. The stored original is never altered.
 */
import { alreadyAudited } from '../audit/denial-marks.js';
import { audit } from '../audit/audit.service.js';
import { downloadAsBuffer } from '../storage/object-store.js';
import { logger } from '../utils/logger.js';
import { deriveWatermarkId, embedInvisibleWatermark } from './watermark.service.js';

export interface WorkingCopy {
  bytes: Buffer;
  fileName: string;
  mimeType: string;
  /** Null when the copy carries no watermark. */
  watermarkId: string | null;
}

export interface WorkingCopySource {
  id: string;
  caseId: string;
  storageKey: string;
  originalFileName: string;
  detectedMimeType: string | null;
}

/** Raster pictures. A vector drawing is text and holds no pixels to mark. */
const canCarryWatermark = (mimeType: string) => mimeType.startsWith('image/') && mimeType !== 'image/svg+xml';

export async function buildWorkingCopy(
  evidence: WorkingCopySource,
  userId: string,
  sessionId: string,
): Promise<WorkingCopy> {
  const mimeType = evidence.detectedMimeType ?? 'application/octet-stream';
  const original = await downloadAsBuffer(evidence.storageKey);
  if (!canCarryWatermark(mimeType)) {
    return { bytes: original, fileName: evidence.originalFileName, mimeType, watermarkId: null };
  }

  try {
    const watermarkId = deriveWatermarkId({ userId, sessionId, evidenceFileId: evidence.id });
    const bytes = await embedInvisibleWatermark(original, watermarkId);
    // The marked copy is always a PNG, whatever the original was.
    const fileName = `${evidence.originalFileName.replace(/\.[^./\\]*$/, '')}.png`;
    return { bytes, fileName, mimeType: 'image/png', watermarkId };
  } catch (error) {
    const failure = error instanceof Error ? error : new Error('The watermark could not be applied');
    await audit
      .record({
        action: 'EVIDENCE_DOWNLOAD',
        actorType: 'USER',
        outcome: 'ERROR',
        userId,
        caseId: evidence.caseId,
        resourceType: 'evidence',
        resourceId: evidence.id,
        metadata: { delivered: false, reason: failure.message },
      })
      .catch((err) => logger.error(err, '[audit] a refused download could not be recorded'));
    throw alreadyAudited(failure);
  }
}
