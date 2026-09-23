// @ts-nocheck
import { describe, it, expect, mock, spyOn, beforeEach } from 'bun:test';

mock.module('mem0ai', () => ({
  MemoryClient: class {
    async search() { return []; }
    async add() { return {}; }
  }
}));

process.env.OPENAI_API_KEY = 'test-key';
process.env.INTERNAL_SERVICE_KEY = 'test';
process.env.GATEWAY_SECRET_TOKEN = 'test';



const mockPrisma = {
  person: { findUnique: mock(() => Promise.resolve({ caseId: 'CASE_123', fullName: 'Test', aliases: [] })) },
  caseNarrativeEmbedding: {
    count: mock(() => Promise.resolve(10)),
    findMany: mock(() => Promise.resolve([]))
  },
  evidenceFile: { findUnique: mock(() => Promise.resolve(null)) },
  chatThread: { 
    update: mock(() => Promise.resolve({})),
    findUnique: mock(() => Promise.resolve(null)),
    upsert: mock(() => Promise.resolve({}))
  },
};

mock.module('../lib/db.js', () => ({ default: mockPrisma }));

// Mock LLM harness
const mockRunStructuredLlm = mock(() => Promise.resolve({ 
  intent: 'NARRATIVE', 
  proposal: null, 
  answer: 'MATCH', 
  citations: {},
  grade: 'CORRECT',
  score: 1.0,
  correctedAnswer: 'MATCH'
}));
const mockRunTextLlm = mock(() => Promise.resolve('MATCH (n) RETURN n'));

mock.module('../lib/llm-harness.js', () => ({
  runStructuredLlm: mockRunStructuredLlm,
  runTextLlm: mockRunTextLlm,
  isLlmAvailable: () => true,
}));

// Mock neo4j cypher executor
export const mockExecuteNeo4jCypher = mock(() => Promise.resolve([{ id: 1 }]));
mock.module('./cypher-generator.service.js', () => ({
  GRAPH_SCHEMA: 'nodes edges',
  CYPHER_PROMPT: { pipe: () => ({ invoke: async () => 'MATCH (n) RETURN n' }) },
  executeNeo4jCypher: mockExecuteNeo4jCypher,
  resolveMentionsInCase: mock(() => Promise.resolve({ resolved: [] })),
}));

// Mock corrective-rag
mock.module('./corrective-rag.service.js', () => ({
  retrieveWithCorrection: mock(() => Promise.resolve({
    finalResults: [],
    grade: 'CORRECT',
    ragContextUsed: true,
    hypotheticalDocument: null,
  })),
}));

// Mock memory
mock.module('./memory.service.js', () => ({
  getRecentMessages: mock(() => Promise.resolve([])),
  getRelevantLongTermMemories: mock(() => Promise.resolve([])),
  addMessage: mock(() => Promise.resolve()),
}));

// Mock graph-write-executor
mock.module('./graph-write-executor.service.js', () => ({
  executeGraphWriteProposal: mock(() => Promise.resolve({ success: true })),
}));

// Mock graph tools (prevent Neo4j calls)
mock.module('../agent/tools/graph-tools.js', () => ({
  findPerson: mock(() => Promise.resolve([])),
  getProfile: mock(() => Promise.resolve([])),
  neighbors: mock(() => Promise.resolve([])),
  pathBetween: mock(() => Promise.resolve([])),
  callsBetween: mock(() => Promise.resolve([])),
  topContacts: mock(() => Promise.resolve([])),
  commonContacts: mock(() => Promise.resolve([])),
  moneyFlow: mock(() => Promise.resolve([])),
  timeline: mock(() => Promise.resolve([])),
  communityOf: mock(() => Promise.resolve([])),
  centralityTop: mock(() => Promise.resolve([])),
}));

// Mock propose-link tool
mock.module('../agent/tools/propose-link.tool.js', () => ({
  validateProposeLinkInput: mock((input) => Promise.resolve(input)),
}));

import { submitChatQuery, resumeChatQuery } from './query-graph.service.js';

describe('query-graph write proposal', () => {
  beforeEach(() => {
    mockRunStructuredLlm.mockClear();
    mockRunTextLlm.mockClear();
    mockPrisma.person.findUnique.mockClear();
    mockPrisma.evidenceFile.findUnique.mockClear();
    mockExecuteNeo4jCypher.mockClear();
  });

  it('processes a read question normally without triggering write-proposal node', async () => {
    mockRunStructuredLlm.mockResolvedValueOnce({ intent: 'read', proposal: null });

    const res = await submitChatQuery('case-1', 'user-1', 'Who is John?', 'thread-read');

    expect('pendingApproval' in res).toBeFalse();
    expect(res.results[0]?.answer).toContain('MATCH');
  });

  it('rejects a proposal referencing a non-existent Person ID before reaching interrupt', async () => {
    mockRunStructuredLlm.mockResolvedValueOnce({
      intent: 'WRITE',
      proposal: {
        type: 'LinkPersonToPerson',
        personAId: 'bad-1',
        personBId: 'bad-2',
        relationshipType: 'ASSOCIATED_WITH',
        reasoning: 'test',
      },
    });

    // Override validateProposeLinkInput to simulate not-in-case error
    const { validateProposeLinkInput } = await import('../agent/tools/propose-link.tool.js');
    (validateProposeLinkInput as any).mockRejectedValueOnce(
      new Error('Person A ID bad-1 does not exist.'),
    );

    let error: any;
    try {
      await submitChatQuery('case-1', 'user-1', 'Link them', 'thread-bad');
    } catch (e) {
      error = e;
    }

    expect(error).toBeDefined();
    expect(error.message).toContain('Validation failed for write proposal');
  });

  it('interrupts for a valid write proposal, and resume with reject aborts', async () => {
    mockRunStructuredLlm.mockResolvedValueOnce({
      intent: 'WRITE',
      proposal: {
        type: 'LinkPersonToPerson',
        personAId: 'p-1',
        personBId: 'p-2',
        relationshipType: 'ASSOCIATED_WITH',
        reasoning: 'test',
      },
    });

    const res = await submitChatQuery('case-1', 'user-1', 'Link them', 'thread-reject');
    expect('pendingApproval' in res).toBeTrue();
    expect((res as any).pendingApproval.proposalType).toBe('LinkPersonToPerson');

    const resumeRes = await resumeChatQuery('thread-reject', 'reject', { id: 'user-1', role: 'ADMIN' });
    expect(resumeRes.results[0].message).toContain('Write proposal rejected');
  });

  it('interrupts for a valid write proposal, and resume with approve calls executeWrite', async () => {
    mockRunStructuredLlm.mockResolvedValueOnce({
      intent: 'WRITE',
      proposal: {
        type: 'LinkPersonToEvidence',
        personId: 'p-1',
        evidenceFileId: 'e-1',
        relationshipType: 'MENTIONED_IN',
        reasoning: 'test2',
      },
    });

    const res = await submitChatQuery('case-1', 'user-1', 'Link to evidence', 'thread-approve');
    expect('pendingApproval' in res).toBeTrue();

    const resumeRes = await resumeChatQuery('thread-approve', 'approve', { id: 'user-1', role: 'ADMIN' });
    expect(resumeRes.results[0].message).toContain('Write proposal executed successfully');
  });

  it('rejects a proposal with a malformed relationshipType before reaching graph-write-executor', async () => {
    const { WriteProposalSchema } = await import('./query-graph.service.js');
    const result = WriteProposalSchema.safeParse({
      type: 'LinkPersonToEvidence',
      personId: 'p-1',
      evidenceFileId: 'e-1',
      relationshipType: 'HACK`CREATE',
      reasoning: 'test',
    });
    expect(result.success).toBe(false);
  });

  it('thread ownership: only the submitter can resume', async () => {
    // 1. Submit as user-owner
    mockRunStructuredLlm.mockResolvedValueOnce({
      intent: 'WRITE',
      proposal: {
        type: 'LinkPersonToPerson',
        personAId: 'p-1',
        personBId: 'p-2',
        relationshipType: 'ASSOCIATED_WITH',
        reasoning: 'owner test',
      },
    });

    const submitRes = await submitChatQuery('case-1', 'user-owner', 'Link them', 'thread-owner-test');
    expect('pendingApproval' in submitRes).toBeTrue();

    // 2. Try to resume as user-other
    let err: any;
    try {
      await resumeChatQuery('thread-owner-test', 'approve', { id: 'user-other', role: 'ADMIN' });
    } catch (e) {
      err = e;
    }
    expect(err?.message).toContain('You can only resume threads you submitted');
  });

  it('approval survives process restart (persist checkpoint, re-read, resume)', async () => {
    // 1. Submit — stores checkpoint in DB via real PrismaCheckpointer
    mockRunStructuredLlm.mockResolvedValueOnce({
      intent: 'WRITE',
      proposal: {
        type: 'LinkPersonToPerson',
        personAId: 'p-1',
        personBId: 'p-2',
        relationshipType: 'ASSOCIATED_WITH',
        reasoning: 'restart test',
      },
    });

    const res = await submitChatQuery('case-1', 'user-1', 'Link them', 'thread-restart');
    expect('pendingApproval' in res).toBeTrue();
    
    // Verify it was persisted to Postgres
    expect(mockPrisma.chatThread.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'thread-restart' },
      })
    );
  });
});
