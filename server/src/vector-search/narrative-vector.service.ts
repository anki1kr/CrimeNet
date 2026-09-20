import { logger } from '../utils/logger.js';
/**
 * Narrative Vector Service.
 *
 * Wraps similarity search against the Pinecone index populated during ingestion.
 * Used for both direct semantic search and as RAG context for NLQ.
 */
import { getVectorStore, getHybridVectorStore, pinecone } from '../lib/pinecone.js';
import { env } from '../env.js';

export interface SemanticSearchResult {
  text: string;
  metadata: Record<string, unknown>;
  score?: number;
}

/**
 * Searches the narrative vectors for a specific case.
 *
 * @param caseId - The case ID to scope the search to (namespace: `case:{caseId}`).
 * @param query - The user's semantic query.
 * @param k - Number of results to return.
 * @returns Array of text snippets and their source metadata.
 */
export async function searchCaseNarrative(
  caseId: string,
  query: string,
  k: number = 5,
): Promise<SemanticSearchResult[]> {
  const namespace = `case:${caseId}`;
  const store = env.RAG_HYBRID_SEARCH_ENABLED 
    ? await getHybridVectorStore(namespace)
    : await getVectorStore(namespace);
  
  const fetchCount = env.RAG_RERANK_ENABLED ? Math.max(k * 4, 20) : k;
  let results = await store.similaritySearchWithScore(query, fetchCount);
  
  if (env.RAG_RERANK_ENABLED && results.length > 0) {
    try {
      const documents = results.map(([doc, _]) => doc.pageContent);
      const rerankResponse = await pinecone.inference.rerank({
        model: env.RAG_RERANK_MODEL,
        query,
        documents,
        topN: env.RAG_RERANK_TOP_N,
        returnDocuments: false,
      });

      const rerankedResults: [any, number][] = [];
      for (const ranked of rerankResponse.data) {
        const original = results[ranked.index];
        if (original) {
          rerankedResults.push([original[0], ranked.score]);
        }
      }
      
      results = rerankedResults;
    } catch (error) {
      logger.warn(error, `[narrative-vector] Reranking failed for query "${query}":`);
      // Fallback to top-k of original results
      results = results.slice(0, k);
    }
  }

  return results.map(([doc, score]) => ({
    text: doc.pageContent,
    metadata: doc.metadata,
    score,
  }));
}

