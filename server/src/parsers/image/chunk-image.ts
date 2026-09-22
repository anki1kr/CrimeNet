import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { registerParser } from '../registry.js';
import type { FileParser, ParsedChunk, ParserOptions } from '../types.js';
import { env } from '../../env.js';
import { createAndAnchorArtifact } from '../../utils/artifact.js';
import { extractStructuredFields } from '../doc/extract-structured-fields.js';
import prisma from '../../lib/db.js';

const DEFAULT_CHUNK_SIZE    = 1_000;
const DEFAULT_CHUNK_OVERLAP = 100;

const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const;
type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

const imageParser: FileParser = {
  mimeTypes: [...IMAGE_MIME_TYPES],

  async parse(buffer: Buffer, opts: ParserOptions): Promise<ParsedChunk[]> {
    const chunkSize    = opts.chunkSize    ?? DEFAULT_CHUNK_SIZE;
    const chunkOverlap = opts.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;
    const mimeType     = (opts.mimeType ?? 'image/jpeg') as ImageMimeType;

    if (!env.DOCUMENT_ANALYSIS_SERVICE_URL) {
      throw new Error('DOCUMENT_ANALYSIS_SERVICE_URL required for image parsing');
    }

    const formData = new FormData();
    formData.append('file', new Blob([buffer as any], { type: mimeType }), opts.fileName || 'image.img');

    const res = await fetch(`${env.DOCUMENT_ANALYSIS_SERVICE_URL}/analyze`, {
      method: 'POST',
      headers: { 'x-internal-service-key': env.INTERNAL_SERVICE_KEY },
      body: formData
    });

    if (!res.ok) {
      throw new Error(`Image analysis failed: ${res.status}`);
    }

    const result = await res.json() as { pages: any[] };
    const text = result.pages[0]?.text?.trim() || '';

    if (opts.sourceId && text) {
      await createAndAnchorArtifact(opts.sourceId, 'OCR_TEXT', text, 'document-analysis-service', '1.0');
      
      const confidence = result.pages[0]?.confidence ?? 1.0;
      if (confidence < 0.7) {
        await prisma.evidenceFile.update({
          where: { id: opts.sourceId },
          data: { processingStatus: 'NEEDS_REVIEW' }
        });
      }
    }

    const splitter = new RecursiveCharacterTextSplitter({ chunkSize, chunkOverlap });
    const texts = text ? await splitter.splitText(text) : [];

    const chunks: ParsedChunk[] = [];

    for (let chunkIndex = 0; chunkIndex < texts.length; chunkIndex++) {
      const chunkText = texts[chunkIndex]!.trim();
      const startOffset = text.indexOf(chunkText);
      const endOffset = startOffset >= 0 ? startOffset + chunkText.length : undefined;
      chunks.push({
        text: chunkText,
        metadata: {
          page: 1, totalPages: 1, chunkIndex,
          fileName: opts.fileName, mimeType,
          startOffset, endOffset,
          ...(opts.sourceId !== undefined && { sourceId: opts.sourceId }),
        },
      });
    }

    if (chunks.length === 0) {
      chunks.push({
        text: 'Image with no extractable text.',
        metadata: {
          page: 1, totalPages: 1, chunkIndex: 0,
          fileName: opts.fileName, mimeType,
          ...(opts.sourceId !== undefined && { sourceId: opts.sourceId }),
        },
      });
    }

    return chunks;
  },
};

registerParser(imageParser);
