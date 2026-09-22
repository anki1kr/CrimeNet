/**
 * Process-source service — pure functions called by the Inngest pipeline.
 *
 * Each function maps 1-to-1 to an Inngest step. They are pure in the
 * sense that they have no awareness of HTTP or Inngest internals — they
 * accept typed inputs and return typed outputs, making them independently
 * testable and composable.
 */

import { randomUUID } from 'crypto';
import { downloadAsBuffer } from '../storage/object-store.js';
import { rawChunk } from '../parsers/index.js';
import {
  batchCreateNarrativeEmbeddings,
} from '../repositories/narrative-embedding.repository.js';
import type { ParsedChunk } from '../parsers/types.js';

// ---------------------------------------------------------------------------
// Step 1: Download from R2 and chunk
// ---------------------------------------------------------------------------

export interface ChunkSourceInput {
  r2ObjectKey: string;
  fileName: string;
  mimeType: string;
  evidenceFileId: string;
}

/**
 * Downloads the raw file from R2 and runs it through the parser pipeline.
 * Returns an ordered array of `ParsedChunk`s ready for embedding.
 */
export async function chunkSourceFile(
  input: ChunkSourceInput,
): Promise<ParsedChunk[]> {
  const buffer = await downloadAsBuffer(input.r2ObjectKey);

  return rawChunk({
    buffer,
    fileName:  input.fileName,
    mimeType:  input.mimeType,
    sourceId:  input.evidenceFileId,
  });
}

// ---------------------------------------------------------------------------
// Step 1.5: Extract entities and relations
// ---------------------------------------------------------------------------

import { extractEntitiesAndRelations } from '../nlp/ner-client.service.js';
import { processExtractedRelations } from '../nlp/relation-extraction.service.js';
import { extractStructuredFields } from '../parsers/doc/extract-structured-fields.js';

/**
 * Runs each chunk's text through the Python NER service and attaches the
 * extracted entities and relations to the chunk metadata.
 */
export async function extractEntitiesFromChunks(
  chunks: ParsedChunk[],
): Promise<ParsedChunk[]> {
  const processedChunks = await Promise.all(
    chunks.map(async (chunk) => {
      // Skip empty or purely visual chunks (though NER service could just return empty)
      if (!chunk.text || chunk.text.trim().length === 0) {
        return chunk;
      }
      
      const struct = extractStructuredFields(chunk.text);
      
      let extractedEntities: any[] = [];
      let extractedRelations: any[] = [];
      
      if (struct.narrativeText.length > 0) {
        const res = await extractEntitiesAndRelations(struct.narrativeText);
        extractedEntities = res.entities;
        extractedRelations = processExtractedRelations(res.relations);
      }
      
      return {
        ...chunk,
        metadata: {
          ...chunk.metadata,
          extractedEntities,
          extractedRelations,
          recognizedFields: struct.recognizedFields,
          unrecognizedFields: struct.unrecognizedFields,
        },
      };
    })
  );

  return processedChunks;
}

// ---------------------------------------------------------------------------
// Step 2: Save chunks to Postgres
// ---------------------------------------------------------------------------

export interface SaveChunksInput {
  chunks: ParsedChunk[];
  caseId: string;
  evidenceFileId: string;
}

export interface SavedEmbeddingRow {
  id: string;
  textSnippet: string;
  chunkIndex: number;
}

/**
 * Persists every chunk as a `CaseNarrativeEmbedding` row in Postgres.
 * Returns the created rows so their PG IDs can be used as Pinecone vector IDs.
 */
export async function saveChunksToPg(
  input: SaveChunksInput,
): Promise<SavedEmbeddingRow[]> {
  const { computeContentHash } = await import('../vector/embedding.provider.js');
  const { env } = await import('../env.js');
  const rows = input.chunks.map((chunk, i) => ({
    id:             randomUUID(), // PG PK = Pinecone vector ID
    caseId:         input.caseId,
    evidenceFileId: input.evidenceFileId,
    textSnippet:    chunk.text,
    extractedEntities: chunk.metadata.extractedEntities,
    recognizedFields: chunk.metadata.recognizedFields,
    unrecognizedFields: chunk.metadata.unrecognizedFields,
    chunkIndex:     i,
    page:           chunk.metadata.page,
    contentHash:    computeContentHash(chunk.text),
    embeddingModel: env.EMBEDDING_MODEL || 'text-embedding-3-small',
    embeddingDim:   env.EMBEDDING_DIM || 1536,
    startOffset:    chunk.metadata.startOffset,
    endOffset:      chunk.metadata.endOffset,
    sectionPath:    chunk.metadata.sectionPath,
  }));

  const created = await batchCreateNarrativeEmbeddings(rows);

  return created.map((row, i) => ({
    id:          row.id,
    textSnippet: row.textSnippet,
    chunkIndex:  i,
  }));
}
