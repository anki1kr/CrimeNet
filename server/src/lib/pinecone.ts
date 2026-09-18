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
import { env } from '../env.js';

// ---------------------------------------------------------------------------
// Singletons — one client and one embeddings model for the whole process
// ---------------------------------------------------------------------------

/** Raw Pinecone SDK client. Auto-reads PINECONE_API_KEY from env. */
export const pinecone = new PineconeClient();

/**
 * OpenAI embeddings using `text-embedding-3-small`.
 * Produces 1536-dim vectors — make sure your Pinecone index dimension matches.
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
  const pineconeIndex = pinecone.Index(env.PINECONE_INDEX_NAME);

  return PineconeStore.fromExistingIndex(embeddings, {
    pineconeIndex,
    namespace,
    maxConcurrency: 5, // max parallel batch requests; each batch holds up to 1000 vectors
  });
}

/**
 * Returns a custom store wrapper that natively executes hybrid search
 * (dense + sparse) against a separate dotproduct-metric Pinecone index.
 */
export async function getHybridVectorStore(namespace: string) {
  if (!env.PINECONE_HYBRID_INDEX_NAME) {
    throw new Error('PINECONE_HYBRID_INDEX_NAME is not set, cannot use hybrid search');
  }
  const pineconeIndex = pinecone.Index(env.PINECONE_HYBRID_INDEX_NAME);

  return {
    similaritySearchWithScore: async (query: string, k: number): Promise<[Document, number][]> => {
      // 1. Generate dense vector
      const [denseVector] = await embeddings.embedDocuments([query]);

      // 2. Generate sparse vector
      const sparseResult = await pinecone.inference.embed({
        model: 'pinecone-sparse-english-v0',
        inputs: [query],
        parameters: { inputType: 'query', truncate: 'END' }
      });
      
      const sparseData = sparseResult.data[0];
      if (sparseData.vectorType !== 'sparse' || !sparseData.sparseValues || !sparseData.sparseIndices) {
        throw new Error('Unexpected sparse vector shape from Pinecone Inference API');
      }

      // 3. Apply alpha for weighting
      const alpha = env.RAG_HYBRID_ALPHA;
      const scaledDense = denseVector.map((v: number) => v * alpha);
      const scaledSparse = {
        indices: sparseData.sparseIndices,
        values: sparseData.sparseValues.map(v => v * (1 - alpha))
      };

      // 4. Query Pinecone
      const queryResponse = await pineconeIndex.namespace(namespace).query({
        vector: scaledDense,
        sparseVector: scaledSparse,
        topK: k,
        includeMetadata: true
      });

      return (queryResponse.matches || []).map(match => {
        const metadata = match.metadata || {};
        const text = (metadata.text as string) || '';
        
        // Remove text from metadata to match LangChain Document interface if needed
        const { text: _text, ...restMetadata } = metadata;

        return [{ pageContent: text, metadata: restMetadata }, match.score ?? 0];
      });
    },

    addDocuments: async (documents: Document[], options: { ids?: string[] }) => {
      if (!options.ids || documents.length !== options.ids.length) {
        throw new Error('Ids are required and must match the length of documents array');
      }
      
      const texts = documents.map(d => d.pageContent);
      
      // 1. Generate dense vectors
      const denseVectors = await embeddings.embedDocuments(texts);
      
      // 2. Generate sparse vectors
      const sparseResult = await pinecone.inference.embed({
        model: 'pinecone-sparse-english-v0',
        inputs: texts,
        parameters: { inputType: 'passage', truncate: 'END' }
      });

      const records = documents.map((doc, i) => {
        const sparseData = sparseResult.data[i];
        if (sparseData.vectorType !== 'sparse' || !sparseData.sparseValues || !sparseData.sparseIndices) {
          throw new Error('Unexpected sparse vector shape for document');
        }

        return {
          id: options.ids![i],
          values: denseVectors[i],
          sparseValues: {
            indices: sparseData.sparseIndices,
            values: sparseData.sparseValues
          },
          // Langchain convention: store pageContent in metadata.text
          metadata: { ...doc.metadata, text: doc.pageContent }
        };
      });

      // Upsert in batches of 100
      const batchSize = 100;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        await pineconeIndex.namespace(namespace).upsert(batch);
      }
    }
  };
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