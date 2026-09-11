/**
 * PDF chunk-pages — the `chunkPage` step of the PDF parsing pipeline.
 *
 * For every page emitted by `extractPages`, we run LangChain's
 * `RecursiveCharacterTextSplitter` which respects semantic boundaries:
 *   paragraph → line → sentence → word
 *
 * Chunks never span two pages, so every chunk carries an exact `page`
 * citation in its metadata — critical for the NotebookLM-style UX.
 *
 * Self-registers the PDF parser into the global registry on import, so
 * callers need only `import './parsers/pdf/chunk-pages.js'` (or import it
 * transitively via `parsers/index.ts`) to activate it.
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { registerParser } from '../registry.ts';
import { extractPages } from './extract-pages.ts';
import type { FileParser, PageText, ParsedChunk, ParserOptions } from '../types.ts';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_CHUNK_SIZE = 1000;
const DEFAULT_CHUNK_OVERLAP = 100;
const PDF_MIME_TYPE = 'application/pdf' as const;

// ---------------------------------------------------------------------------
// Core chunking logic (pure, exported for direct testing)
// ---------------------------------------------------------------------------

/**
 * Chunk an array of `PageText` objects into `ParsedChunk`s.
 *
 * Each page is split independently using `RecursiveCharacterTextSplitter` so
 * that chunks never cross page boundaries.  Short pages that fit under
 * `chunkSize` become exactly one chunk; long pages become multiple chunks,
 * all tagged with the same `page` number.
 *
 * @param pages   - Ordered `PageText` array from `extractPages`.
 * @param opts    - Chunking + metadata options.
 */
export async function chunkPages(
  pages: PageText[],
  opts: Partial<ParserOptions> = {},
): Promise<ParsedChunk[]> {
  const chunkSize = opts.chunkSize ?? DEFAULT_CHUNK_SIZE;
  const chunkOverlap = opts.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;
  const fileName = opts.fileName ?? '';
  const mimeType = PDF_MIME_TYPE;

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap,
    // Default separators: \n\n → \n → ". " → " " → ""
    // This preserves paragraph → line → sentence → word order.
  });

  const chunks: ParsedChunk[] = [];

  for (const page of pages) {
    const texts = await splitter.splitText(page.text);

    for (let chunkIndex = 0; chunkIndex < texts.length; chunkIndex++) {
      // Non-null assertion is safe: we iterate within the array bounds.
      const text = texts[chunkIndex]!.trim();

      // Drop degenerate chunks that are pure whitespace after splitting.
      if (text.length === 0) continue;

      chunks.push({
        text,
        metadata: {
          page: page.pageNumber,
          totalPages: page.totalPages,
          chunkIndex,
          fileName,
          mimeType,
          // Only include sourceId when the caller supplied one.
          ...(opts.sourceId !== undefined && { sourceId: opts.sourceId }),
        },
      });
    }
  }

  return chunks;
}

// ---------------------------------------------------------------------------
// FileParser implementation + self-registration
// ---------------------------------------------------------------------------

/**
 * The PDF `FileParser` implementation.
 *
 * Wires `extractPages` → `chunkPages` into the single `parse` method that
 * the registry calls through `rawChunk`.
 */
const pdfParser: FileParser = {
  mimeTypes: [PDF_MIME_TYPE],

  async parse(buffer: Buffer, opts: ParserOptions): Promise<ParsedChunk[]> {
    const pages = await extractPages(buffer);
    return chunkPages(pages, opts);
  },
};

// Self-register when this module is imported.
registerParser(pdfParser);
