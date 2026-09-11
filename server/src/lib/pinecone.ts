/**
 * Pinecone client setup and shared upsert helper.
 *
 * All Pinecone interactions in the application go through this module.
 * Concrete callers (Inngest steps, services) only import `upsertToNamespace`
 * — they never touch the raw Pinecone SDK directly.
 */

import { Pinecone } from '@pinecone-database/pinecone';
import type { IntegratedRecord, RecordMetadata } from '@pinecone-database/pinecone';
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

// ---------------------------------------------------------------------------
// Singleton client
// ---------------------------------------------------------------------------

export const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY,
});

// ---------------------------------------------------------------------------
// Index accessor (lazy — resolves the host on first call)
// ---------------------------------------------------------------------------

/**
 * Returns the `Index` instance for the configured index name.
 * The optional `indexHost` override is for production use where you pin to a
 * stable host URL instead of resolving by name on every request.
 *
 * @see https://docs.pinecone.io/guides/manage-data/target-an-index#target-by-index-host-recommended
 */
export const getPineconeIndex = (indexHost?: string) => {
  const indexName = process.env.PINECONE_INDEX_NAME!; // guarded above
  return indexHost
    ? pinecone.index(indexName, indexHost)
    : pinecone.index(indexName);
};

// ---------------------------------------------------------------------------
// Upsert options type
// ---------------------------------------------------------------------------

/**
 * Options for `upsertToNamespace`.
 *
 * @typeParam T - Shape of the metadata / extra fields stored on each record.
 *   Defaults to `RecordMetadata` (open `Record<string, RecordMetadataValue>`).
 *
 * @example
 * ```ts
 * // With typed metadata:
 * await upsertToNamespace<{ category: string; page: number }>({
 *   namespace: 'source-abc',
 *   records: [
 *     { _id: 'chunk-1', chunk_text: 'hello', category: 'intro', page: 1 },
 *   ],
 * });
 * ```
 */
export interface UpsertOptions<T extends RecordMetadata = RecordMetadata> {
  /**
   * Pinecone namespace to upsert into.
   * Use a per-source or per-workspace namespace for multi-tenancy isolation.
   *
   * @example `"source-abc123"` | `"workspace-xyz"`
   */
  namespace: string;

  /**
   * Records to upsert.  Every record MUST include either `id` or `_id`.
   * Additional fields (e.g. `chunk_text`, `category`) are stored as metadata
   * and — if the index has integrated embeddings — the designated text field
   * is automatically embedded by Pinecone.
   *
   * @see https://docs.pinecone.io/guides/index-data/upsert-data
   */
  records: Array<IntegratedRecord<T>>;

  /**
   * Optional index host override for production.  When provided the SDK
   * targets this host directly and skips the name-resolution network call.
   *
   * @see https://docs.pinecone.io/guides/manage-data/target-an-index#target-by-index-host-recommended
   */
  indexHost?: string;
}

// ---------------------------------------------------------------------------
// Public upsert helper
// ---------------------------------------------------------------------------

/**
 * Upsert records into a Pinecone namespace.
 *
 * This is the **single function** all callers use to write data into Pinecone.
 * It encapsulates index resolution, namespace scoping, and the SDK call —
 * so adding a cross-cutting concern (logging, retry policy, metrics) means
 * editing exactly one place.
 *
 * For indexes with integrated embeddings (like `llama-text-embed-v2`), Pinecone
 * converts the designated text field to a dense vector automatically.
 * For bring-your-own-embedding indexes, include a `values` field on each record.
 *
 * @typeParam T - Record metadata shape (inferred when you pass typed records).
 *
 * @example Basic usage from an Inngest step:
 * ```ts
 * import { upsertToNamespace } from '../lib/pinecone.js';
 *
 * await upsertToNamespace({
 *   namespace: `source-${sourceId}`,
 *   records: chunks.map((chunk, i) => ({
 *     _id: `${sourceId}-p${chunk.metadata.page}-c${chunk.metadata.chunkIndex}`,
 *     chunk_text: chunk.text,
 *     page:        chunk.metadata.page,
 *     totalPages:  chunk.metadata.totalPages,
 *     fileName:    chunk.metadata.fileName,
 *     mimeType:    chunk.metadata.mimeType,
 *     sourceId:    chunk.metadata.sourceId ?? sourceId,
 *   })),
 * });
 * ```
 *
 * @throws {Error} When `records` is empty (caught early to avoid a no-op API call).
 * @throws {PineconeArgumentError} When a record is missing both `id` and `_id`.
 */
export async function upsertToNamespace<T extends RecordMetadata = RecordMetadata>(
  opts: UpsertOptions<T>,
): Promise<void> {
  const { namespace, records, indexHost } = opts;

  if (records.length === 0) {
    throw new Error('[pinecone] upsertToNamespace called with an empty records array.');
  }

  const index = getPineconeIndex(indexHost);

  // Scope to the namespace — the SDK sends the namespace in the request URL.
  await index.namespace(namespace).upsertRecords({ records });
}

// const dummy = [
//         {
//             "_id": "rec1",
//             "text": "Apples are a great source of dietary fiber, which supports digestion and helps maintain a healthy gut.",
//             "category": "digestive system", 
//         },
//         {
//             "_id": "rec2",
//             "text": "Apples originated in Central Asia and have been cultivated for thousands of years, with over 7,500 varieties available today.",
//             "category": "cultivation",
//         },
//         {
//             "_id": "rec3",
//             "text": "Rich in vitamin C and other antioxidants, apples contribute to immune health and may reduce the risk of chronic diseases.",
//             "category": "immune system",
//         },
//         {
//             "_id": "rec4",
//             "text": "The high fiber content in apples can also help regulate blood sugar levels, making them a favorable snack for people with diabetes.",
//             "category": "endocrine system",
//         }
// ]
// await upsertToNamespace({namespace:"mehul",records:dummy})
// console.log('[pinecone] Dummy records upserted successfully');