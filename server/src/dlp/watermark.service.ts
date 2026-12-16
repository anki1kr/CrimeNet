/**
 * X2 — Watermark Service
 *
 * Two layers of watermarking:
 *
 * 1. VISIBLE (dynamic): Full name + badge/ID + station + timestamp + short
 *    session ID + IP hash overlaid diagonally on every raster tile at low
 *    opacity, plus a corner stamp. Provides instant visual accountability.
 *    Implemented by the document-analysis-service /render endpoint.
 *
 * 2. INVISIBLE (forensic): An HMAC-derived 32-bit payload (userId + sessionId
 *    + evidenceFileId + unix-minute) embedded into downloaded copies.
 *    Implemented by the document-analysis-service /watermark/embed endpoint.
 *    Survives JPEG q70 and 50% resize with measurable probability (see docs).
 *
 * The ORIGINAL stored in R2 is NEVER altered.
 * Working copies carry the watermark. Section 63 packages (P22) always
 * use the original + hash.
 */
import { createHmac } from 'crypto';
import { env } from '../env.js';
import { serviceHeaders } from '../utils/service-headers.js';

export interface WatermarkProfile {
  text: string;         // Visible watermark text
  watermarkId: string;  // Invisible payload hex (first 8 chars shown in UI)
}

const DOC_SERVICE = env.DOCUMENT_ANALYSIS_SERVICE_URL;

/**
 * Derive the 32-byte invisible watermark payload for this delivery.
 * Based on HMAC-SHA256 over (userId:sessionId:evidenceFileId:minute).
 * The same inputs always produce the same id, enabling reverse lookup.
 */
export function deriveWatermarkId(opts: {
  userId: string;
  sessionId: string;
  evidenceFileId: string;
  /** Unix time truncated to the minute — default: now */
  minuteEpoch?: number;
}): string {
  const secret = env.WATERMARK_HMAC_SECRET ?? 'dev-only-watermark-secret-min16';
  const minute = opts.minuteEpoch ?? Math.floor(Date.now() / 60000);
  const payload = `${opts.userId}:${opts.sessionId}:${opts.evidenceFileId}:${minute}`;
  return createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * Build the dynamic visible watermark text for a user+session.
 */
export function buildWatermarkText(opts: {
  userName: string;
  userEmail: string;
  badgeId?: string;
  stationName: string;
  sessionShort: string; // first 8 chars of session id
  ipHash: string;       // first 8 chars of IP hash
}): string {
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const badge = opts.badgeId ? ` [${opts.badgeId}]` : '';
  return [
    `${opts.userName}${badge}`,
    opts.userEmail,
    opts.stationName,
    ts,
    `SID:${opts.sessionShort} IP:${opts.ipHash}`,
  ].join(' | ');
}

/**
 * Call the document-analysis-service /render endpoint.
 * Returns PNG bytes of the rasterized, visibly watermarked page.
 *
 * @param storageKey   R2 object key for the evidence file
 * @param page         1-based page number (always 1 for images)
 * @param watermarkText  Full visible watermark string
 * @param classification  Case classification — drives opacity/blur
 */
export async function renderTile(opts: {
  storageKey: string;
  page: number;
  watermarkText: string;
  classification?: string;
  /** `[x1, y1, x2, y2]` in the pixels of a photograph: render only that part. */
  crop?: [number, number, number, number];
}): Promise<Buffer> {
  const res = await fetch(`${DOC_SERVICE}/render`, {
    method: 'POST',
    headers: serviceHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      storageKey: opts.storageKey,
      page: opts.page,
      watermarkText: opts.watermarkText,
      classification: opts.classification ?? 'ROUTINE',
      crop: opts.crop,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => 'unknown');
    throw new Error(`Document service /render failed: ${res.status} ${body}`);
  }

  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

/**
 * Embed an invisible forensic watermark into a buffer via the document service.
 * Returns the watermarked buffer (PNG).
 * If the service is unavailable, returns the original buffer (degraded mode).
 */
export async function embedInvisibleWatermark(
  imageBuffer: Buffer,
  watermarkId: string,
): Promise<Buffer> {
  try {
    const formData = new FormData();
    formData.append('file', new Blob([imageBuffer], { type: 'image/png' }), 'image.png');
    formData.append('payload', watermarkId.slice(0, 32)); // 32-hex chars = 128 bits

    const res = await fetch(`${DOC_SERVICE}/watermark/embed`, {
      method: 'POST',
      headers: serviceHeaders(),
      body: formData,
    });

    if (!res.ok) return imageBuffer; // Degraded: serve without invisible mark

    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  } catch {
    return imageBuffer; // Network error — degraded mode
  }
}

/**
 * Decode the invisible watermark from an uploaded image via the document service.
 * Returns the raw hex payload and a confidence score (0–1).
 * Used by the AUDIT_LOGGER /api/watermark/trace endpoint.
 */
export async function traceWatermark(
  imageBuffer: Buffer,
): Promise<{ payload: string | null; confidence: number }> {
  const formData = new FormData();
  formData.append('file', new Blob([imageBuffer], { type: 'image/png' }), 'trace.png');

  const res = await fetch(`${DOC_SERVICE}/watermark/trace`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: formData,
  });

  if (!res.ok) return { payload: null, confidence: 0 };

  const data = await res.json() as { payload?: string; confidence?: number };
  return { payload: data.payload ?? null, confidence: data.confidence ?? 0 };
}
