import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
import { searchCaseNarrative } from './narrative-vector.service.js';
import { env } from '../env.js';

const mockPineconeInference = {
  rerank: mock(() => Promise.resolve({ data: [] }))
};

const mockSimilaritySearchWithScore = mock(() => Promise.resolve([]));

mock.module('../lib/pinecone.js', () => ({
  getVectorStore: async () => ({
    similaritySearchWithScore: mockSimilaritySearchWithScore
  }),
  pinecone: {
    inference: mockPineconeInference
  }
}));

describe('Narrative Vector Service', () => {
  const originalRerankEnabled = env.RAG_RERANK_ENABLED;

  beforeEach(() => {
    mockPineconeInference.rerank.mockClear();
    mockSimilaritySearchWithScore.mockClear();
  });

  afterEach(() => {
    // Note: Zod coerce parses to primitive values, but we can just assign the primitive directly for tests
    (env as any).RAG_RERANK_ENABLED = originalRerankEnabled;
  });

  it('searches normally when RAG_RERANK_ENABLED is false', async () => {
    (env as any).RAG_RERANK_ENABLED = false;
    mockSimilaritySearchWithScore.mockResolvedValueOnce([
      [{ pageContent: 'doc1', metadata: { id: 1 } }, 0.9],
      [{ pageContent: 'doc2', metadata: { id: 2 } }, 0.8]
    ] as any);

    const results = await searchCaseNarrative('case-1', 'query', 2);
    
    expect(results.length).toBe(2);
    expect(results[0]?.text).toBe('doc1');
    expect(mockPineconeInference.rerank).not.toHaveBeenCalled();
    expect(mockSimilaritySearchWithScore).toHaveBeenCalledWith('query', 2);
  });

  it('overfetches and reranks when RAG_RERANK_ENABLED is true', async () => {
    (env as any).RAG_RERANK_ENABLED = true;
    mockSimilaritySearchWithScore.mockResolvedValueOnce([
      [{ pageContent: 'doc1', metadata: { id: 1 } }, 0.8],
      [{ pageContent: 'doc2', metadata: { id: 2 } }, 0.9]
    ] as any);
    
    mockPineconeInference.rerank.mockResolvedValueOnce({
      data: [
        { index: 1, score: 0.95 },
        { index: 0, score: 0.85 }
      ] as any
    });

    const results = await searchCaseNarrative('case-1', 'query', 2);
    
    expect(mockSimilaritySearchWithScore).toHaveBeenCalledWith('query', 20); // Math.max(2 * 4, 20)
    expect(mockPineconeInference.rerank).toHaveBeenCalled();
    
    expect(results.length).toBe(2);
    expect(results[0]?.text).toBe('doc2'); // reranked first
    expect(results[1]?.text).toBe('doc1');
  });

  it('falls back to top-k similarity search gracefully if reranking fails', async () => {
    (env as any).RAG_RERANK_ENABLED = true;
    mockSimilaritySearchWithScore.mockResolvedValueOnce([
      [{ pageContent: 'doc1', metadata: { id: 1 } }, 0.8],
      [{ pageContent: 'doc2', metadata: { id: 2 } }, 0.7],
      [{ pageContent: 'doc3', metadata: { id: 3 } }, 0.6]
    ] as any);
    
    mockPineconeInference.rerank.mockRejectedValueOnce(new Error('Pinecone API down'));

    const results = await searchCaseNarrative('case-1', 'query', 2);
    
    // Should fallback to original top 2
    expect(results.length).toBe(2);
    expect(results[0]?.text).toBe('doc1');
    expect(results[1]?.text).toBe('doc2');
  });
});
