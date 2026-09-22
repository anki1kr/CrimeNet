import { logger } from '../utils/logger.js';
import { PineconeStore } from '../vector/pinecone.store.js';
import { OpenAIEmbeddingProvider } from '../vector/embedding.provider.js';
import { env } from '../env.js';
import prisma from '../lib/db.js';
import { Pinecone } from '@pinecone-database/pinecone';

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
  
  // We use the new pinecone store directly
  const store = new PineconeStore(env.RAG_HYBRID_SEARCH_ENABLED ? env.PINECONE_HYBRID_INDEX_NAME : env.PINECONE_INDEX_NAME);
  const embeddingProvider = new OpenAIEmbeddingProvider();
  
  const fetchCount = env.RAG_RERANK_ENABLED ? Math.max(k * 4, 20) : k;

  // 1. Embed query
  const [denseVector] = await embeddingProvider.embed([queries.retrievalQuery]);

  let sparseVector = undefined;
  if (env.RAG_HYBRID_SEARCH_ENABLED) {
    const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
    const sparseResult = await pc.inference.embed({
      model: 'pinecone-sparse-english-v0',
      inputs: [queries.retrievalQuery],
      parameters: { inputType: 'query', truncate: 'END' }
    });
    
    const sparseData = sparseResult.data[0]!;
    if (sparseData.vectorType !== 'sparse') throw new Error('Unexpected sparse vector shape');
    
    const alpha = env.RAG_HYBRID_ALPHA;
    // apply alpha
    const scaledDense = denseVector!.map(v => v * alpha);
    const scaledSparse = {
      indices: sparseData.sparseIndices,
      values: sparseData.sparseValues.map(v => v * (1 - alpha))
    };

    sparseVector = scaledSparse;
    denseVector!.splice(0, denseVector!.length, ...scaledDense);
  }

  // 2. Search Pinecone (only gets IDs/Metadata, no text!)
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
      caseId: caseId // extra safety!
    }
  });

  const chunkMap = new Map(dbChunks.map(c => [c.id, c.textSnippet]));

  // Re-map the results to inject text
  let results = rawResults.map(r => {
    return {
      doc: {
        pageContent: chunkMap.get(r.metadata!.chunkId!) || '',
        metadata: r.metadata!
      },
      score: r.score ?? 0
    };
  }).filter(r => r.doc.pageContent !== ''); // Drop if missing in DB

  // 4. Rerank using ORIGINAL rerankQuery
  if (env.RAG_RERANK_ENABLED && results.length > 0) {
    try {
      const documents = results.map(r => r.doc.pageContent);
      const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
      const rerankResponse = await pc.inference.rerank({
        model: env.RAG_RERANK_MODEL,
        query: queries.rerankQuery, // ORIGINAL question
        documents,
        topN: env.RAG_RERANK_TOP_N,
        returnDocuments: false,
      });

      const rerankedResults: any[] = [];
      for (const ranked of rerankResponse.data) {
        const original = results[ranked.index];
        if (original) {
          rerankedResults.push({ doc: original.doc, score: ranked.score });
        }
      }
      
      results = rerankedResults;
    } catch (error) {
      logger.warn(error, `[narrative-vector] Reranking failed for query "${queries.rerankQuery}":`);
      // Fallback
      results = results.slice(0, k);
    }
  }

  return results.map(r => ({
    text: r.doc.pageContent,
    metadata: r.doc.metadata,
    score: r.score,
  }));
}
