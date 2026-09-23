import { env } from '../env.js';
import prisma from '../lib/db.js';
import { getRerankerProvider } from '../providers/reranker.provider.js';
import { getVectorStore } from '../providers/vector-store.factory.js';
import { OpenAIEmbeddingProvider } from '../providers/embedding.provider.js';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { getHarnessLlm } from '../lib/llm-harness.js';
import type { SemanticSearchResult } from '../vector-search/narrative-vector.service.js';

export interface RetrievedChunk extends SemanticSearchResult {
  chunkId: string;
}

const HYDE_PROMPT = ChatPromptTemplate.fromMessages([
  ['system', 'Write a hypothetical excerpt from a police intelligence report that perfectly answers the question. Do not explain, just write the excerpt.'],
  ['user', '{question}']
]);

const MULTI_QUERY_PROMPT = ChatPromptTemplate.fromMessages([
  ['system', 'You are an AI assistant. Generate 2 different paraphrased versions of the user question to aid in dense vector retrieval. Output exactly 2 lines.'],
  ['user', '{question}']
]);

export async function generateRetrievalVariants(question: string, useHyde: boolean): Promise<string[]> {
  const variants = [question];
  if (!useHyde) return variants;

  const llm = getHarnessLlm();
  if (llm) {
    try {
      const [hydeRes, mqRes] = await Promise.all([
        HYDE_PROMPT.pipe(llm).pipe(new StringOutputParser()).invoke({ question }),
        MULTI_QUERY_PROMPT.pipe(llm).pipe(new StringOutputParser()).invoke({ question })
      ]);
      variants.push(hydeRes);
      variants.push(...mqRes.split('\n').filter(l => l.trim().length > 0).slice(0, 2));
    } catch (e) {
      // fallback gracefully
    }
  }
  return variants;
}

export function fuseResults(resultsLists: RetrievedChunk[][], k = 60, limit = 40): RetrievedChunk[] {
  const scores = new Map<string, { doc: RetrievedChunk, rrfScore: number }>();
  
  for (const list of resultsLists) {
    list.forEach((res, index) => {
      const id = res.chunkId;
      const rank = index + 1;
      const current = scores.get(id) || { doc: res, rrfScore: 0 };
      current.rrfScore += 1 / (k + rank);
      scores.set(id, current);
    });
  }

  return Array.from(scores.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .map(x => x.doc)
    .slice(0, limit);
}

export async function checkSmallCaseMode(caseId: string): Promise<boolean> {
  const count = await prisma.caseNarrativeEmbedding.count({ where: { caseId } });
  const limit = env.RAG_LONGCONTEXT_TOKENS ? parseInt(env.RAG_LONGCONTEXT_TOKENS, 10) / 256 : 390;
  return count < limit;
}

export async function retrieveSmallCase(caseId: string): Promise<RetrievedChunk[]> {
  const chunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { caseId },
    orderBy: [{ evidenceFileId: 'asc' }, { chunkIndex: 'asc' }]
  });
  return chunks.map(c => ({
    text: c.textSnippet,
    chunkId: c.id,
    metadata: { chunkId: c.id, evidenceFileId: c.evidenceFileId },
    score: 1.0
  }));
}

export async function retrieveLookup(caseId: string, question: string, entities: any[]): Promise<RetrievedChunk[]> {
  const textMatches = await prisma.caseNarrativeEmbedding.findMany({
    where: { caseId, textSnippet: { contains: entities[0]?.mention || question, mode: 'insensitive' } },
    take: 10
  });

  return textMatches.map(c => ({
    text: c.textSnippet,
    chunkId: c.id,
    metadata: { chunkId: c.id },
    score: 1.0
  }));
}

export async function retrieveNarrative(caseId: string, question: string, intent: string): Promise<RetrievedChunk[]> {
  const isSmallCase = await checkSmallCaseMode(caseId);
  if (isSmallCase) {
    return retrieveSmallCase(caseId);
  }

  const wordCount = question.split(/\s+/).length;
  const useHyde = wordCount >= 6 && intent !== 'LOOKUP';
  const variants = await generateRetrievalVariants(question, useHyde);
  
  const store = getVectorStore();
  const embeddingProvider = new OpenAIEmbeddingProvider();
  const namespace = `case:${caseId}`;

  const fetchVariant = async (v: string): Promise<RetrievedChunk[]> => {
    const [dense] = await embeddingProvider.embed([v]);
    let sparse = undefined;

    // Sparse embeddings only supported with Pinecone hybrid index
    if (env.RAG_HYBRID_SEARCH_ENABLED && env.VECTOR_STORE === 'pinecone') {
      const { Pinecone } = await import('@pinecone-database/pinecone');
      const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
      const sparseResult = await pc.inference.embed({
        model: 'pinecone-sparse-english-v0',
        inputs: [v],
        parameters: { inputType: 'query', truncate: 'END' }
      });
      const sparseData = sparseResult.data[0] as any;
      const alpha = env.RAG_HYBRID_ALPHA;
      sparse = {
        indices: sparseData.sparseIndices,
        values: sparseData.sparseValues.map((val: number) => val * (1 - alpha))
      };
      dense!.splice(0, dense!.length, ...dense!.map(val => val * alpha));
    }

    const res = await store.query(namespace, { vector: dense!, sparse, topK: 40 });
    return res.map(r => ({
      text: '',
      chunkId: r.metadata?.chunkId as string,
      metadata: r.metadata || {},
      score: r.score
    }));
  };

  const resultsLists = await Promise.all(variants.map(fetchVariant));
  let fused = fuseResults(resultsLists, 60, 40);

  if (fused.length > 0) {
    const chunkIds = fused.map(f => f.chunkId);
    const dbChunks = await prisma.caseNarrativeEmbedding.findMany({ where: { id: { in: chunkIds }, caseId } });
    
    // Parent-child small-to-big
    const chunksToFetch = dbChunks.map(c => c.parentChunkId || c.id);
    const finalChunks = await prisma.caseNarrativeEmbedding.findMany({ where: { id: { in: chunksToFetch }, caseId } });
    const chunkMap = new Map(finalChunks.map(c => [c.id, c]));
    
    fused = fused.map(f => {
      const originalDb = dbChunks.find(d => d.id === f.chunkId);
      if (!originalDb) return null;
      const targetDb = chunkMap.get(originalDb.parentChunkId || originalDb.id);
      if (!targetDb) return null;
      return { ...f, text: targetDb.textSnippet, chunkId: targetDb.id };
    }).filter(Boolean) as RetrievedChunk[];
  }

  if (fused.length > 0 && env.RAG_RERANK_ENABLED) {
    try {
      const reranker = getRerankerProvider();
      const rankedResults = await reranker.rerank(question, fused.map(f => f.text), 8);
      const reranked: RetrievedChunk[] = [];
      for (const ranked of rankedResults) {
        if (fused[ranked.index]) {
          reranked.push({ ...fused[ranked.index]!, score: ranked.score });
        }
      }
      fused = reranked;
    } catch (_err) {
      fused = fused.slice(0, 8);
    }
  }

  return fused.slice(0, 8);
}

export async function executeGraphQuery(_caseId: string, _question: string): Promise<string[]> {
  // Graph query via P16 tools - returns structured facts from Neo4j
  return [];
}
