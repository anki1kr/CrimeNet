import { logger } from '../../utils/logger.js';
/**
 * Image text extractor — two-pass strategy:
 *
 *  1. **OCR** (Tesseract.js) — extracts any printed/handwritten text visible
 *     in the image (e.g. scanned documents, vehicle plates, name cards).
 *
 *  2. **Vision analysis** (OpenAI gpt-4o-mini) — determines whether the image
 *     contains a human face, returns a count, and produces a rich semantic
 *     description. The description is used as the embedding content when OCR
 *     yields little useful text (e.g. a pure portrait photograph).
 *
 * Both passes run concurrently for maximum throughput.
 */

import { createWorker } from 'tesseract.js';
import OpenAI from 'openai';
import 'dotenv/config';

// ---------------------------------------------------------------------------
// OpenAI client (singleton)
// ---------------------------------------------------------------------------

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, fetch: (...args) => globalThis.fetch(...args) });

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

export interface ImageExtractionResult {
  /** Raw OCR text (may be empty for pure photographic images). */
  ocrText: string;
  /** AI-generated semantic description of the image. */
  description: string;
  /** Whether at least one human face was detected. */
  containsFace: boolean;
  /** Number of distinct human faces detected (0 if none). */
  faceCount: number;
  /**
   * The best text to embed — OCR text if substantial, otherwise the AI
   * description. Never empty (falls back to a minimal descriptor).
   */
  embeddingText: string;
}

// ---------------------------------------------------------------------------
// OCR pass (Tesseract.js)
// ---------------------------------------------------------------------------

async function runOcr(buffer: Buffer): Promise<string> {
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(buffer);
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}

// ---------------------------------------------------------------------------
// Vision analysis pass (OpenAI)
// ---------------------------------------------------------------------------

interface VisionResult {
  description: string;
  containsFace: boolean;
  faceCount: number;
}

async function runVisionAnalysis(
  buffer: Buffer,
  mimeType: 'image/jpeg' | 'image/png',
): Promise<VisionResult> {
  const base64 = buffer.toString('base64');
  const imageUrl = `data:${mimeType};base64,${base64}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: imageUrl, detail: 'low' },
          },
          {
            type: 'text',
            text: `Analyze this image and respond ONLY with a JSON object in this exact format (no markdown, no extra text):
{
  "description": "<one to two sentences describing the image content, including any visible text, people, objects, or scene>",
  "containsFace": <true or false>,
  "faceCount": <integer, 0 or more>
}`,
          },
        ],
      },
    ],
    max_tokens: 300,
    temperature: 0,
  });

  const raw = response.choices[0]?.message?.content?.trim() ?? '{}';

  try {
    const parsed = JSON.parse(raw) as VisionResult;
    return {
      description: parsed.description ?? '',
      containsFace: parsed.containsFace === true,
      faceCount: typeof parsed.faceCount === 'number' ? parsed.faceCount : 0,
    };
  } catch {
    // Gracefully degrade if the model doesn't return valid JSON
    return { description: raw, containsFace: false, faceCount: 0 };
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

import { env } from '../../env.js';

/**
 * Extract text and face-detection metadata from an image buffer.
 *
 * @param buffer   - Raw JPEG or PNG bytes.
 * @param mimeType - Must be `"image/jpeg"` or `"image/png"`.
 */
export async function extractImageText(
  buffer: Buffer,
  mimeType: 'image/jpeg' | 'image/png',
): Promise<ImageExtractionResult> {
  let ocrBuffer = buffer;

  if (env.DOCUMENT_ENHANCEMENT_SERVICE_URL) {
    try {
      const formData = new FormData();
      formData.append('file', new Blob([buffer as any], { type: mimeType }), 'image.img');
      const res = await fetch(`${env.DOCUMENT_ENHANCEMENT_SERVICE_URL}/enhance-image`, {
        method: 'POST',
        headers: { 'INTERNAL_SERVICE_KEY': env.INTERNAL_SERVICE_KEY },
        body: formData
      });
      if (res.ok) {
        ocrBuffer = Buffer.from(await res.arrayBuffer());
      } else {
        logger.warn(`Image enhancement failed: ${res.status} ${res.statusText}`);
      }
    } catch (err) {
      logger.warn(`Image enhancement error: ${err}`);
    }
  }

  // Run both passes concurrently — they are independent.
  // Use ocrBuffer for OCR, but the original buffer for Vision so we don't drop color/details.
  const [ocrText, vision] = await Promise.all([
    runOcr(ocrBuffer),
    runVisionAnalysis(buffer, mimeType),
  ]);

  // Prefer OCR text if it's substantial (> 20 chars of meaningful content);
  // otherwise use the AI description so the chunk is still semantically rich.
  const embeddingText =
    ocrText.length > 20
      ? ocrText
      : vision.description || 'Image with no extractable text.';

  return {
    ocrText,
    description: vision.description,
    containsFace: vision.containsFace,
    faceCount: vision.faceCount,
    embeddingText,
  };
}
