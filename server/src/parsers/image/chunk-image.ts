/**
 * Image parser — handles JPEG and PNG files.
 *
 * Pipeline:
 *   1. Tesseract.js OCR — extracts printed/handwritten text.
 *   2. OpenAI Vision — detects faces, generates a semantic description.
 *   3. RecursiveCharacterTextSplitter — chunks the embedding text.
 *
 * Face-detection metadata (`containsFace`, `faceCount`, `imageDescription`)
 * is embedded in every chunk's metadata so the Inngest pipeline can create
 * `FaceEmbedding` Postgres rows without re-running detection.
 *
 * Self-registers for `image/jpeg` and `image/png` on import.
 */

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { registerParser } from '../registry.ts';
import { extractImageText } from './extract-image-text.ts';
import type { FileParser, ParsedChunk, ParserOptions } from '../types.ts';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_CHUNK_SIZE    = 1_000;
const DEFAULT_CHUNK_OVERLAP = 100;

const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

// ---------------------------------------------------------------------------
// Core parser implementation
// ---------------------------------------------------------------------------

const imageParser: FileParser = {
  mimeTypes: [...IMAGE_MIME_TYPES],

  async parse(buffer: Buffer, opts: ParserOptions): Promise<ParsedChunk[]> {
    const chunkSize    = opts.chunkSize    ?? DEFAULT_CHUNK_SIZE;
    const chunkOverlap = opts.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;
    const mimeType     = (opts.mimeType ?? 'image/jpeg') as ImageMimeType;

    // --- Extraction ----------------------------------------------------
    const result = await extractImageText(buffer, mimeType);

    // --- Chunking ----------------------------------------------------------
    const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
    const texts    = await splitter.splitText(result.embeddingText);

    const chunks: ParsedChunk[] = [];

    for (let chunkIndex = 0; chunkIndex < texts.length; chunkIndex++) {
      const text = texts[chunkIndex]!.trim();
      if (text.length === 0) continue;

      chunks.push({
        text,
        metadata: {
          page:       1, // images are treated as a single-page document
          totalPages: 1,
          chunkIndex,
          fileName:   opts.fileName,
          mimeType,
          ...(opts.sourceId !== undefined && { sourceId: opts.sourceId }),
          // Image-specific — used by the Inngest pipeline to create FaceEmbedding rows
          containsFace:     result.containsFace,
          faceCount:        result.faceCount,
          imageDescription: result.description,
        },
      });
    }

    // If chunking produced nothing (very short text), emit one chunk from
    // the description so the image is still indexed.
    if (chunks.length === 0) {
      chunks.push({
        text: result.embeddingText || result.description || 'Uploaded image.',
        metadata: {
          page: 1, totalPages: 1, chunkIndex: 0,
          fileName: opts.fileName, mimeType,
          ...(opts.sourceId !== undefined && { sourceId: opts.sourceId }),
          containsFace:     result.containsFace,
          faceCount:        result.faceCount,
          imageDescription: result.description,
        },
      });
    }

    return chunks;
  },
};

// Self-register both MIME types on import.
registerParser(imageParser);
