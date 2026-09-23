import { logger } from '../utils/logger.js';
import { getVectorStore } from '../providers/vector-store.factory.js';
import { OpenAIEmbeddingProvider } from '../providers/embedding.provider.js';
import { getRerankerProvider } from '../providers/reranker.provider.js';
import { env } from '../env.js';
import prisma from '../lib/db.js';

export interface SemanticSearchResult {
  text: string;
  metadata: Record<string, unknown>;
  score?: number;
}

export async function searchCaseNarrative(
  caseId: string,
  queries: { retrievalQuery: string; rerankQuery: string },
  k: number = 5,
): Promise<SemanticSearchResult[]> {
  const namespace = `case:${caseId}`;
  const store = getVectorStore();
  const embeddingProvider = new OpenAIEmbeddingProvider();
  
  const fetchCount = env.RAG_RERANK_ENABLED ? Math.max(k * 4, 20) : k;

  // 1. Embed query
  const [denseVector] = await embeddingProvider.embed([queries.retrievalQuery]);

  let sparseVector = undefined;
  if (env.RAG_HYBRID_SEARCH_ENABLED && env.VECTOR_STORE === 'pinecone') {
    // Sparse embeddings only supported with Pinecone hybrid index
    const { Pinecone } = await import('@pinecone-database/pinecone');
    const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
    const sparseResult = await pc.inference.embed({
      model: 'pinecone-sparse-english-v0',
      inputs: [queries.retrievalQuery],
      parameters: { inputType: 'query', truncate: 'END' }
    });
    
    const sparseData = sparseResult.data[0]!;
    if (sparseData.vectorType !== 'sparse') throw new Error('Unexpected sparse vector shape');
    
    const alpha = env.RAG_HYBRID_ALPHA;
    const scaledDense = denseVector!.map(v => v * alpha);
    sparseVector = {
      indices: sparseData.sparseIndices,
      values: sparseData.sparseValues.map(v => v * (1 - alpha))
    };
    denseVector!.splice(0, denseVector!.length, ...scaledDense);
  }

  // 2. Query vector store
  let rawResults = await store.query(namespace, {
    vector: denseVector!,
    sparse: sparseVector,
    topK: fetchCount
  });

  if (rawResults.length === 0) return [];

  // 3. Hydrate text from Postgres
  const chunkIds = rawResults.map(r => r.metadata?.chunkId).filter(Boolean) as string[];
  const dbChunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { 
      id: { in: chunkIds },
      caseId: caseId
    }
  });

  const chunkMap = new Map(dbChunks.map(c => [c.id, c.textSnippet]));

  let results = rawResults.map(r => ({
    doc: {
      pageContent: chunkMap.get(r.metadata!.chunkId as string) || '',
      metadata: r.metadata!
    },
    score: r.score ?? 0
  })).filter(r => r.doc.pageContent !== '');

  // 4. Rerank using the configured provider
  if (env.RAG_RERANK_ENABLED && results.length > 0) {
    try {
      const reranker = getRerankerProvider();
      const documents = results.map(r => r.doc.pageContent);
      const rankedResults = await reranker.rerank(queries.rerankQuery, documents, env.RAG_RERANK_TOP_N);

      const rerankedResults: typeof results = [];
      for (const ranked of rankedResults) {
        const original = results[ranked.index];
        if (original) {
          rerankedResults.push({ doc: original.doc, score: ranked.score });
        }
      }
      results = rerankedResults;
    } catch (error) {
      logger.warn(error, `[narrative-vector] Reranking failed for query "${queries.rerankQuery}":`);
      results = results.slice(0, k);
    }
  }

  return results.slice(0, k).map(r => ({
    text: r.doc.pageContent,
    metadata: r.doc.metadata,
    score: r.score,
  }));
}
