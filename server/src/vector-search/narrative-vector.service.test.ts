import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
import { searchCaseNarrative } from './narrative-vector.service.js';
import { env } from '../env.js';

// Mock dependencies
const mockPineconeStoreQuery = mock(() => Promise.resolve([]));
const mockOpenAIEmbed = mock(() => Promise.resolve([[0.1, 0.2]]));

mock.module('../vector/pinecone.store.js', () => ({
  PineconeStore: class {
    constructor() {}
    query = mockPineconeStoreQuery;
  }
}));

mock.module('../vector/embedding.provider.js', () => ({
  OpenAIEmbeddingProvider: class {
    embed = mockOpenAIEmbed;
  }
}));

const mockPrismaFindMany = mock(() => Promise.resolve([]));
mock.module('../lib/db.js', () => ({
  default: {
    caseNarrativeEmbedding: {
      findMany: mockPrismaFindMany
    }
  }
}));

const mockPineconeInference = {
  rerank: mock(() => Promise.resolve({ data: [] })),
  embed: mock(() => Promise.resolve({ data: [{ vectorType: 'sparse', sparseIndices: [1], sparseValues: [0.5] }] }))
};

mock.module('@pinecone-database/pinecone', () => ({
  Pinecone: class {
    inference = mockPineconeInference;
  }
}));


describe('Narrative Vector Service', () => {
  const originalRerankEnabled = env.RAG_RERANK_ENABLED;
  const originalHybridEnabled = env.RAG_HYBRID_SEARCH_ENABLED;

  beforeEach(() => {
    mockPineconeStoreQuery.mockClear();
    mockOpenAIEmbed.mockClear();
    mockPrismaFindMany.mockClear();
    mockPineconeInference.rerank.mockClear();
    mockPineconeInference.embed.mockClear();
  });

  afterEach(() => {
    (env as any).RAG_RERANK_ENABLED = originalRerankEnabled;
    (env as any).RAG_HYBRID_SEARCH_ENABLED = originalHybridEnabled;
  });

  it('searches normally when RAG_RERANK_ENABLED is false', async () => {
    (env as any).RAG_RERANK_ENABLED = false;
    (env as any).RAG_HYBRID_SEARCH_ENABLED = false;

    mockPineconeStoreQuery.mockResolvedValueOnce([
      { id: 'vec1', values: [0.1], metadata: { chunkId: 'c1' }, score: 0.9 },
      { id: 'vec2', values: [0.2], metadata: { chunkId: 'c2' }, score: 0.8 }
    ] as any);
    
    mockPrismaFindMany.mockResolvedValueOnce([
      { id: 'c1', textSnippet: 'doc1' },
      { id: 'c2', textSnippet: 'doc2' }
    ] as any);

    const results = await searchCaseNarrative('case-1', { retrievalQuery: 'query', rerankQuery: 'query' }, 2);
    
    expect(results.length).toBe(2);
    expect(results[0]?.text).toBe('doc1');
    expect(results[1]?.text).toBe('doc2');
    expect(mockPineconeInference.rerank).not.toHaveBeenCalled();
    expect(mockPineconeStoreQuery).toHaveBeenCalled();
  });

  it('overfetches and reranks when RAG_RERANK_ENABLED is true', async () => {
    (env as any).RAG_RERANK_ENABLED = true;
    (env as any).RAG_HYBRID_SEARCH_ENABLED = false;
    
    mockPineconeStoreQuery.mockResolvedValueOnce([
      { id: 'vec1', values: [0.1], metadata: { chunkId: 'c1' }, score: 0.8 },
      { id: 'vec2', values: [0.2], metadata: { chunkId: 'c2' }, score: 0.9 }
    ] as any);

    mockPrismaFindMany.mockResolvedValueOnce([
      { id: 'c1', textSnippet: 'doc1' },
      { id: 'c2', textSnippet: 'doc2' }
    ] as any);
    
    mockPineconeInference.rerank.mockResolvedValueOnce({
      data: [
        { index: 1, score: 0.95 },
        { index: 0, score: 0.85 }
      ] as any
    });

    const results = await searchCaseNarrative('case-1', { retrievalQuery: 'query', rerankQuery: 'query' }, 2);
    
    expect(mockPineconeInference.rerank).toHaveBeenCalled();
    
    expect(results.length).toBe(2);
    expect(results[0]?.text).toBe('doc2'); // reranked first
    expect(results[1]?.text).toBe('doc1');
  });

  it('falls back gracefully if reranking fails', async () => {
    (env as any).RAG_RERANK_ENABLED = true;
    (env as any).RAG_HYBRID_SEARCH_ENABLED = false;

    mockPineconeStoreQuery.mockResolvedValueOnce([
      { id: 'vec1', values: [0.1], metadata: { chunkId: 'c1' }, score: 0.8 },
      { id: 'vec2', values: [0.2], metadata: { chunkId: 'c2' }, score: 0.7 },
      { id: 'vec3', values: [0.3], metadata: { chunkId: 'c3' }, score: 0.6 }
    ] as any);

    mockPrismaFindMany.mockResolvedValueOnce([
      { id: 'c1', textSnippet: 'doc1' },
      { id: 'c2', textSnippet: 'doc2' },
      { id: 'c3', textSnippet: 'doc3' }
    ] as any);
    
    mockPineconeInference.rerank.mockRejectedValueOnce(new Error('Pinecone API down'));

    const results = await searchCaseNarrative('case-1', { retrievalQuery: 'query', rerankQuery: 'query' }, 2);
    
    // Should fallback to original top 2
    expect(results.length).toBe(2);
    expect(results[0]?.text).toBe('doc1');
    expect(results[1]?.text).toBe('doc2');
  });
});
