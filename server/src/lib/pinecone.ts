/**
 * Pinecone vector store — LangChain-backed setup.
 *
 * All vector storage interactions in the application go through this module.
 * Callers only ever import `getVectorStore` or `addDocumentsToNamespace` —
 * they never touch the raw Pinecone or LangChain APIs directly.
 */

import { PineconeStore } from '@langchain/pinecone';
import { OpenAIEmbeddings } from '@langchain/openai';
import { Pinecone as PineconeClient } from '@pinecone-database/pinecone';
import type { Document } from '@langchain/core/documents';
import 'dotenv/config';

// ---------------------------------------------------------------------------
// Env-var guards — fail fast at startup, not at first use
// ---------------------------------------------------------------------------

if (!process.env.PINECONE_API_KEY) {
  throw new Error('[pinecone] PINECONE_API_KEY environment variable is not set');
}

if (!process.env.PINECONE_INDEX_NAME) {
  throw new Error('[pinecone] PINECONE_INDEX_NAME environment variable is not set');
}

if (!process.env.OPENAI_API_KEY) {
  throw new Error('[pinecone] OPENAI_API_KEY environment variable is not set');
}

// ---------------------------------------------------------------------------
// Singletons — one client and one embeddings model for the whole process
// ---------------------------------------------------------------------------

/** Raw Pinecone SDK client. Auto-reads PINECONE_API_KEY from env. */
export const pinecone = new PineconeClient();

/**
 * OpenAI embeddings using `text-embedding-3-large`.
 * Produces 3072-dim vectors — make sure your Pinecone index dimension matches.
 */
export const embeddings = new OpenAIEmbeddings({
  model: 'text-embedding-3-small',
});

// ---------------------------------------------------------------------------
// Vector store factory
// ---------------------------------------------------------------------------

/**
 * Returns a `PineconeStore` scoped to the given namespace.
 *
 * The store is created from an existing Pinecone index — no new index is
 * provisioned here. LangChain handles batching, embedding, and upsert.
 *
 * @param namespace - Isolate vectors per source/workspace for multi-tenancy.
 *
 * @example
 * ```ts
 * const store = await getVectorStore('source-abc123');
 * await store.addDocuments(documents, { ids });
 * ```
 */
export async function getVectorStore(namespace: string): Promise<PineconeStore> {
  const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME!);

  return PineconeStore.fromExistingIndex(embeddings, {
    pineconeIndex,
    namespace,
    maxConcurrency: 5, // max parallel batch requests; each batch holds up to 1000 vectors
  });
}

// ---------------------------------------------------------------------------
// Upsert helper
// ---------------------------------------------------------------------------

/**
 * Options for `addDocumentsToNamespace`.
 * 
 * every chunk has => {
 * text:"...",
 * metadata:{
 * page,
 * totalPages,
 * fileName,
 * mimeType,
 * sourceId
 * }
 * }
 *
 * @example
 * ```ts
 * await addDocumentsToNamespace({
 *   namespace: `source-${sourceId}`,
 *   documents: chunks.map(chunk => ({
 *     pageContent: chunk.text,
 *     metadata: {
 *       page:       chunk.metadata.page,
 *       totalPages: chunk.metadata.totalPages,
 *       fileName:   chunk.metadata.fileName,
 *       mimeType:   chunk.metadata.mimeType,
 *       sourceId:   chunk.metadata.sourceId,
 *     },
 *   })),
 *   ids: chunks.map(chunk =>
 *     `${sourceId}-p${chunk.metadata.page}-c${chunk.metadata.chunkIndex}`
 *   ),
 * });
 * ```
 */
export interface AddDocumentsOptions {
  /**
   * Pinecone namespace to upsert into.
   * Isolates vectors per source or workspace for multi-tenancy.
   */
  namespace: string;

  /**
   * LangChain `Document` objects to embed and upsert.
   * Each document's `pageContent` is embedded; `metadata` is stored verbatim.
   */
  documents: Document[];

  /**
   * Stable, deterministic IDs for each document (1-to-1 with `documents`).
   * Re-upserting with the same ID overwrites the existing vector — safe to
   * call multiple times for idempotent indexing pipelines.
   */
  ids: string[];
}

/**
 * Embed and upsert LangChain `Document`s into a Pinecone namespace.
 *
 * This is the **single function** all callers use to write data into Pinecone.
 * LangChain handles embedding generation and batched upserts internally.
 *
 * @throws {Error} When `documents` is empty.
 * @throws {Error} When `documents` and `ids` lengths do not match.
 */
export async function addDocumentsToNamespace(
  opts: AddDocumentsOptions,
): Promise<void> {
  const { namespace, documents, ids } = opts;

  if (documents.length === 0) {
    throw new Error('[pinecone] addDocumentsToNamespace called with an empty documents array.');
  }

  if (documents.length !== ids.length) {
    throw new Error(
      `[pinecone] documents and ids arrays must be the same length. ` +
      `Got ${documents.length} documents and ${ids.length} ids.`,
    );
  }

  const store = await getVectorStore(namespace);
  await store.addDocuments(documents, { ids });
}