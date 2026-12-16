/**
 * DOCX/DOC parser.
 *
 * Pipeline:
 *   1. mammoth — extracts plain text from the DOCX buffer.
 *   2. RecursiveCharacterTextSplitter — chunks within paragraph boundaries.
 *
 * Registered MIME types:
 *   - `application/vnd.openxmlformats-officedocument.wordprocessingml.document` (.docx)
 *   - `application/msword` (.doc — accepted by middleware, rejected with a
 *     helpful error at parse time since mammoth doesn't support binary .doc)
 *
 * Self-registers on import.
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { registerParser } from '../registry.ts';
import { extractDocText } from './extract-doc.ts';
import { extractStructuredFields } from './extract-structured-fields.js';
import type { FileParser, ParsedChunk, ParserOptions } from '../types.ts';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_CHUNK_SIZE    = 1_000;
const DEFAULT_CHUNK_OVERLAP = 100;

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOC_MIME  = 'application/msword';

// ---------------------------------------------------------------------------
// Core parser implementation
// ---------------------------------------------------------------------------

const docParser: FileParser = {
  mimeTypes: [DOCX_MIME, DOC_MIME],

  async parse(buffer: Buffer, opts: ParserOptions): Promise<ParsedChunk[]> {
    const chunkSize    = opts.chunkSize    ?? DEFAULT_CHUNK_SIZE;
    const chunkOverlap = opts.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;

    // Extraction — throws AppError for legacy .doc files.
    const { text } = await extractDocText(buffer, opts.mimeType ?? DOCX_MIME);

    const { recognizedFields, unrecognizedFields } = extractStructuredFields(text);

    // Chunking
    const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
    const texts    = await splitter.splitText(text);

    const chunks: ParsedChunk[] = [];

    for (let chunkIndex = 0; chunkIndex < texts.length; chunkIndex++) {
      const chunkText = texts[chunkIndex]!.trim();
      if (chunkText.length === 0) continue;

      chunks.push({
        text: chunkText,
        metadata: {
          page:       1, // DOCX has no concept of physical pages in plain-text extraction
          totalPages: 1,
          chunkIndex,
          fileName:   opts.fileName,
          mimeType:   opts.mimeType ?? DOCX_MIME,
          ...(opts.sourceId !== undefined && { sourceId: opts.sourceId }),
          recognizedFields,
          unrecognizedFields,
        },
      });
    }

    return chunks;
  },
};

// Self-register both MIME types on import.
registerParser(docParser);
