/**
 * Process-source service — pure functions called by the Inngest pipeline.
 *
 * Each function maps 1-to-1 to an Inngest step. They are pure in the
 * sense that they have no awareness of HTTP or Inngest internals — they
 * accept typed inputs and return typed outputs, making them independently
 * testable and composable.
 */

import { randomUUID } from 'crypto';
import { downloadFromR2 } from '../lib/r2.js';
import { rawChunk } from '../parsers/index.js';
import { addDocumentsToNamespace } from '../lib/pinecone.js';
import {
  batchCreateNarrativeEmbeddings,
  markEmbeddingsSynced,
} from '../repositories/narrative-embedding.repository.js';
import type { ParsedChunk } from '../parsers/types.js';
import type { Document } from '@langchain/core/documents';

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
  const buffer = await downloadFromR2(input.r2ObjectKey);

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
  const rows = input.chunks.map((chunk) => ({
    id:             randomUUID(), // PG PK = Pinecone vector ID
    caseId:         input.caseId,
    evidenceFileId: input.evidenceFileId,
    textSnippet:    chunk.text,
    extractedEntities: chunk.metadata.extractedEntities,
    recognizedFields: chunk.metadata.recognizedFields,
    unrecognizedFields: chunk.metadata.unrecognizedFields,
    // extractedRelations has the same Pinecone-only gap as extractedEntities did, but nothing
    // reads it from Postgres yet — deferred until a consumer needs it.
  }));

  const created = await batchCreateNarrativeEmbeddings(rows);

  return created.map((row, i) => ({
    id:          row.id,
    textSnippet: row.textSnippet,
    chunkIndex:  i,
  }));
}

// ---------------------------------------------------------------------------
// Step 3: Embed and index in Pinecone
// ---------------------------------------------------------------------------

export interface IndexChunksInput {
  chunks: ParsedChunk[];
  savedRows: SavedEmbeddingRow[];
  caseId: string;
  evidenceFileId: string;
}

/**
 * Converts chunks + their PG IDs into LangChain Documents and upserts them
 * into Pinecone under the `case:{caseId}` namespace.
 *
 * Pinecone namespace strategy: every file belonging to the same `Case`
 * lands in the same namespace so semantic search is naturally scoped to
 * an investigation — additional evidence uploaded later is automatically
 * included without re-indexing.
 */
export async function embedAndIndexChunks(
  input: IndexChunksInput,
): Promise<void> {
  const namespace = `case:${input.caseId}`;

  const documents: Document[] = input.chunks.map((chunk) => ({
    pageContent: chunk.text,
    metadata: {
      page:           chunk.metadata.page,
      totalPages:     chunk.metadata.totalPages,
      chunkIndex:     chunk.metadata.chunkIndex,
      fileName:       chunk.metadata.fileName,
      mimeType:       chunk.metadata.mimeType,
      caseId:         input.caseId,
      evidenceFileId: input.evidenceFileId,
      // Image-specific (undefined for non-image chunks)
      ...(chunk.metadata.containsFace !== undefined && {
        containsFace:     chunk.metadata.containsFace,
        faceCount:        chunk.metadata.faceCount,
        imageDescription: chunk.metadata.imageDescription,
      }),
      // NLP-specific
      ...(chunk.metadata.extractedEntities && {
        extractedEntities: JSON.stringify(chunk.metadata.extractedEntities),
      }),
      ...(chunk.metadata.extractedRelations && {
        extractedRelations: JSON.stringify(chunk.metadata.extractedRelations),
      }),
    },
  }));

  const ids = input.savedRows.map((r) => r.id);

  await addDocumentsToNamespace({ namespace, documents, ids });
}

// ---------------------------------------------------------------------------
// Step 4: Mark embeddings as synced
// ---------------------------------------------------------------------------

/**
 * Stamps `pineconeSyncedAt` on each `CaseNarrativeEmbedding` row to
 * confirm the vectors are live in Pinecone. This is the final step that
 * transitions the row from "processing" to "synced" in the UI.
 */
export async function markChunksSynced(ids: string[]): Promise<void> {
  await markEmbeddingsSynced(ids);
}
