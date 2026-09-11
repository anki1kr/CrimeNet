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
  const parser = new PDFParse({ data: buffer });
  const result = (await parser.getText()) as PdfTextResult;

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
