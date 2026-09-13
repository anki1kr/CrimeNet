/**
 * Narrative Vector Service.
 *
 * Wraps similarity search against the Pinecone index populated during ingestion.
 * Used for both direct semantic search and as RAG context for NLQ.
 */
import { getVectorStore } from '../lib/pinecone.js';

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
  const store = await getVectorStore(`case:${caseId}`);
  
  // similaritySearchWithScore returns [Document, number][]
  const results = await store.similaritySearchWithScore(query, k);
  
  return results.map(([doc, score]) => ({
    text: doc.pageContent,
    metadata: doc.metadata,
    score,
  }));
}
