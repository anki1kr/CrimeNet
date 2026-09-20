import { logger } from '../../utils/logger.js';
/**
 * PDF page extractor.
 *
 * Parses a PDF `Buffer` using the `pdf-parse` v2 `PDFParse` class and returns
 * one `PageText` entry per page.  This function is intentionally pure —
 * no chunking, no embedding, no I/O beyond reading the buffer — so it stays
 * independently testable.
 */

import { PDFParse } from 'pdf-parse';
import type { PageText } from '../types.ts';
import { env } from '../../env.js';

// ---------------------------------------------------------------------------
// Internal types that mirror the pdf-parse v2 getText() return shape
// ---------------------------------------------------------------------------

interface PdfPageResult {
  num: number;
  text: string;
}

interface PdfTextResult {
  text: string;
  pages: PdfPageResult[];
  total: number;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract every page from a PDF buffer.
 *
 * Uses `PDFParse.getText()` which iterates the PDF page-by-page internally,
 * giving us per-page text with correct page numbers and a total page count.
 *
 * @param buffer - Raw PDF file content.
 * @returns An ordered array of `PageText` objects, one per page.
 *
 * @throws {Error} When the PDF cannot be parsed (encrypted, corrupted, not a
 *   PDF, etc.)
 */
export async function extractPages(buffer: Buffer): Promise<PageText[]> {
  // PDFParse v2 accepts an options object; passing `data` as a Buffer via
  // the `url` property (which accepts a Uint8Array/Buffer in pdfjs-dist).
  let parser = new PDFParse({ data: buffer });
  let result = (await parser.getText()) as PdfTextResult;

  let hasBlank = result.pages.some(p => p.text.trim().length === 0);

  if (hasBlank && env.DOCUMENT_ENHANCEMENT_SERVICE_URL) {
    logger.warn('PDF has blank pages (likely scanned), attempting full PDF OCR fallback via ocrmypdf...');
    try {
      const formData = new FormData();
      formData.append('file', new Blob([buffer as any], { type: 'application/pdf' }), 'doc.pdf');
      const res = await fetch(`${env.DOCUMENT_ENHANCEMENT_SERVICE_URL}/ocr-pdf`, {
        method: 'POST',
        headers: { 'INTERNAL_SERVICE_KEY': env.INTERNAL_SERVICE_KEY },
        body: formData
      });
      if (res.ok) {
        const ocrBuffer = Buffer.from(await res.arrayBuffer());
        parser = new PDFParse({ data: ocrBuffer });
        result = (await parser.getText()) as PdfTextResult;
        logger.warn('OCR fallback succeeded.');
      } else {
        logger.warn(`OCR fallback failed: ${res.status} ${res.statusText}`);
      }
    } catch (err) {
      logger.warn(`OCR fallback error: ${err}`);
    }
  }

  const totalPages = result.total;
  const pages: PageText[] = [];

  for (const page of result.pages) {
    const text = page.text.trim();

    // Skip blank pages — they produce no useful chunks.
    if (text.length === 0) continue;

    pages.push({
      pageNumber: page.num, // pdf-parse v2 uses 1-based page.num
      totalPages,
      text,
    });
  }

  return pages;
}
