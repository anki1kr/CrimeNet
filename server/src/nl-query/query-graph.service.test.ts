// @ts-nocheck
import { MemoryClient } from 'mem0ai';
import { describe, it, expect, mock, spyOn, beforeEach } from 'bun:test';

mock.module('mem0ai', () => {
    return {
        MemoryClient: class {
            async search() { return []; }
            async add() { return {}; }
        }
    };
});

process.env.OPENAI_API_KEY = 'test-key';
process.env.INTERNAL_SERVICE_KEY = 'test';
process.env.GATEWAY_SECRET_TOKEN = 'test';

const mockPrisma = {
    person: {
        findUnique: mock(() => Promise.resolve(null))
    },
    evidenceFile: {
        findUnique: mock(() => Promise.resolve(null))
    }
};

mock.module('../lib/db.js', () => ({
    default: mockPrisma
}));

// Mock LLM harness so we can force intent and proposal
const mockRunStructuredLlm = mock(() => Promise.resolve({ intent: 'read', proposal: null }));
const mockRunTextLlm = mock(() => Promise.resolve('MATCH (n) RETURN n'));

mock.module('../lib/llm-harness.js', () => ({
    runStructuredLlm: mockRunStructuredLlm,
    runTextLlm: mockRunTextLlm,
    isLlmAvailable: () => true
}));

// Mock neo4j cypher executor
export const mockExecuteNeo4jCypher = mock(() => Promise.resolve([{ id: 1 }]));
mock.module('./cypher-generator.service.js', () => ({
    GRAPH_SCHEMA: 'nodes edges',
    executeNeo4jCypher: mockExecuteNeo4jCypher,
    resolveMentionsInCase: mock(() => Promise.resolve({ resolved: [] }))
}));

// Mock corrective-rag
mock.module('./corrective-rag.service.js', () => ({
    retrieveWithCorrection: mock(() => Promise.resolve({
        finalResults: [],
        grade: 'CORRECT',
        ragContextUsed: true,
        hypotheticalDocument: null
    }))
}));

// Mock memory
mock.module('./memory.service.js', () => ({
    getRecentMessages: mock(() => Promise.resolve([])),
    getRelevantLongTermMemories: mock(() => Promise.resolve([])),
    addMessage: mock(() => Promise.resolve())
}));

// Mock graph-write-executor
mock.module('./graph-write-executor.service.js', () => ({
    executeGraphWriteProposal: mock(() => Promise.resolve({ success: true }))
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
        expect((res as any).results).toEqual([{ id: 1 }]);
        expect(mockExecuteNeo4jCypher).toHaveBeenCalledWith(
            'MATCH (n) RETURN n',
            expect.objectContaining({ caseId: 'case-1' })
        );
    });

    it('rejects a proposal referencing a non-existent Person ID before reaching interrupt', async () => {
        mockRunStructuredLlm.mockResolvedValueOnce({
            intent: 'write',
            proposal: { // @ts-ignore
 // @ts-ignore\n // @ts-ignore
                type: 'LinkPersonToPerson',
                personAId: 'bad-1',
                personBId: 'bad-2',
                relationshipType: 'ASSOCIATED_WITH',
                reasoning: 'test'
            }
        });

        // Prisma returns null by default, simulating non-existent ID
        mockPrisma.person.findUnique.mockResolvedValue(null);

        let error: any;
        try {
            await submitChatQuery('case-1', 'user-1', 'Link them', 'thread-bad');
        } catch (e) {
            error = e;
        }

        expect(error).toBeDefined();
        expect(error.message).toContain('Validation failed for write proposal: Person A ID bad-1 does not exist.');
    });

    it('interrupts for a valid write proposal, and resume with reject aborts', async () => {
        mockRunStructuredLlm.mockResolvedValueOnce({
            intent: 'write',
            proposal: { // @ts-ignore
 // @ts-ignore\n // @ts-ignore
                type: 'LinkPersonToPerson',
                personAId: 'p-1',
                personBId: 'p-2',
                relationshipType: 'ASSOCIATED_WITH',
                reasoning: 'test'
            }
        });

        // Prisma returns something to pass validation
        mockPrisma.person.findUnique.mockResolvedValue({ id: 'p-1' } as any);

        const res = await submitChatQuery('case-1', 'user-1', 'Link them', 'thread-reject');
        
        expect('pendingApproval' in res).toBeTrue();
        expect((res as any).pendingApproval.proposalType).toBe('LinkPersonToPerson');

        const resumeRes = await resumeChatQuery('thread-reject', 'reject', { id: 'user-1', role: 'ADMIN' });
        
        expect(resumeRes.results[0].message).toContain('Write proposal rejected');
    });

    it('interrupts for a valid write proposal, and resume with approve calls placeholder', async () => {
        mockRunStructuredLlm.mockResolvedValueOnce({
            intent: 'write',
            proposal: { // @ts-ignore
 // @ts-ignore\n // @ts-ignore
                type: 'LinkPersonToEvidence',
                personId: 'p-1',
                evidenceFileId: 'e-1',
                relationshipType: 'MENTIONED_IN',
                reasoning: 'test2'
            }
        });

        mockPrisma.person.findUnique.mockResolvedValue({ id: 'p-1' } as any);
        mockPrisma.evidenceFile.findUnique.mockResolvedValue({ id: 'e-1' } as any);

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
            reasoning: 'test'
        });
        expect(result.success).toBe(false);
    });
});


