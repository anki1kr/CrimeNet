import { logger } from '../../utils/logger.js';
/**
 * DOCX text extractor using `mammoth`.
 *
 * mammoth is the standard Node.js library for converting Word Open XML (.docx)
 * files to plain text. It handles nested lists, tables, images (skipped), and
 * preserves paragraph structure for downstream chunking.
 *
 * NOTE: Legacy binary `.doc` files (MIME `application/msword`) are NOT
 * supported by mammoth. If a `.doc` file is detected, this function throws
 * an `AppError` with a clear conversion message rather than silently failing.
 */

import mammoth from 'mammoth';
import { AppError } from '../../types/app-error.js';

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

interface DocExtractionResult {
  /** Full plain-text content of the document. */
  text: string;
  /**
   * Any non-fatal warnings from mammoth (e.g. unsupported styles).
   * Logged server-side but never surfaced to the client.
   */
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract plain text from a DOCX buffer.
 *
 * @param buffer   - Raw DOCX file bytes.
 * @param mimeType - Used solely to detect and reject legacy `.doc` files early.
 * @throws {AppError} 400 — if the file is a legacy `.doc` format.
 */
export async function extractDocText(
  buffer: Buffer,
  mimeType: string,
): Promise<DocExtractionResult> {
  // Reject legacy binary .doc files with a helpful, actionable message.
  if (mimeType === 'application/msword') {
    throw AppError.badRequest(
      400,
      'Legacy .doc files are not supported. Please convert to .docx format (Word 2007 or later) and re-upload.',
    );
  }

  const result = await mammoth.extractRawText({ buffer });

  const text = result.value.trim();
  const warnings = result.messages
    .filter((m) => m.type === 'warning')
    .map((m) => m.message);

  if (warnings.length > 0) {
    logger.warn(warnings, '[parsers/doc] mammoth warnings:');
  }

  if (text.length === 0) {
    throw AppError.unprocessable(
      422,
      'The uploaded DOCX file contains no extractable text. It may be empty or consist solely of images.',
    );
  }

  return { text, warnings };
}

