// @ts-nocheck
import { describe, it, expect, mock } from 'bun:test';
import { executeFallbackQuery } from './fallback-query.service.js';

// Mock getCaseCentrality
mock.module('../graph/analytics/centrality.service.js', () => ({
  getCaseCentrality: mock(() => Promise.resolve([
    { personId: 'p1', fullName: 'John Doe', score: 0.95 }
  ]))
}));

// Mock executeNeo4jCypher
mock.module('./cypher-generator.service.js', () => ({
  executeNeo4jCypher: mock((cypher: string) => {
    return Promise.resolve([{ "p.id": "p2" }]);
  })
}));

// Mock prisma
mock.module('../lib/db.js', () => ({
  default: {
    person: {
      findMany: mock(() => Promise.resolve([
        { id: 'p2', fullName: 'Rahul Sharma' }
      ]))
    }
  }
}));

describe('Fallback Query Service', () => {
  it('handles most connected person query', async () => {
    const res = await executeFallbackQuery('case-1', 'who is the most connected person');
    expect(res.cypher).toContain('Fallback Mode: Executed getCaseCentrality() internally');
    expect(res.results.length).toBe(1);
    expect(res.results[0]['p.fullName']).toBe('John Doe');
    expect(res.ragContext[0]).toContain('LLM Unavailable');
  });

  it('handles 1-hop connection query', async () => {
    const res = await executeFallbackQuery('case-1', 'who is connected to rahul sharma');
    expect(res.cypher).toContain('MATCH (p:Person {id: $personId})-[r]-(neighbor)');
    expect(res.ragContext[0]).toContain('rahul sharma');
  });

  it('throws an error for unrecognized queries', async () => {
    let error;
    try {
      await executeFallbackQuery('case-1', 'what is the meaning of life');
    } catch (e) {
      error = e;
    }
    expect(error).toBeDefined();
    expect((error as Error).message).toContain('Natural-language query is temporarily degraded');
  });
});

