// @ts-nocheck
import { describe, it, expect, mock, spyOn, beforeEach, afterEach } from 'bun:test';

const mockEnv = {
  env: {
    FACE_RECOGNITION_SERVICE_URL: 'http://test',
    INTERNAL_SERVICE_KEY: 'test-internal-service-key-longer-than-16',
    RAG_PIPELINE_MODE: 'agentic',
    DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
    BETTER_AUTH_SECRET: 'test-auth-secret-needs-to-be-16-chars',
    BETTER_AUTH_URL: 'http://localhost:3000',
    GOOGLE_CLIENT_ID: 'google-client-id',
    GOOGLE_CLIENT_SECRET: 'google-client-secret',
    ALLOWED_GOOGLE_WORKSPACE_DOMAIN: 'example.com',
    PINECONE_API_KEY: 'pinecone-key',
    PINECONE_INDEX_NAME: 'pinecone-index',
    OPENAI_API_KEY: 'openai-key',
    R2_ACCOUNT_ID: 'r2-account',
    R2_ACCESS_KEY_ID: 'r2-access',
    R2_SECRET_ACCESS_KEY: 'r2-secret',
    R2_BUCKET_NAME: 'r2-bucket',
    GATEWAY_SECRET_TOKEN: 'gateway-token-longer-than-16-chars',
    MEM0_API_KEY: 'mem0-key'
  }
};
mock.module('../../env.js', () => mockEnv);
mock.module('../env.js', () => mockEnv);

const mockPrisma = {
    case: {
        findUnique: mock(() => Promise.resolve({ policeStationId: 'station-A', classification: 'ROUTINE' }))
    },
    caseAssignment: {
        findFirst: mock(() => null)
    },
    breakGlassGrant: {
        findFirst: mock(() => null)
    }
};
mock.module('../../lib/db.js', () => ({ default: mockPrisma }));

const mockLogAuditAction = mock(() => Promise.resolve());
mock.module('../../audit/audit.service.js', () => ({ logAuditAction: mockLogAuditAction }));

const mockExecute = mock(() => Promise.resolve({ success: true }));
mock.module('../graph-write-executor.service.js', () => ({
    executeGraphWriteProposal: mockExecute
}));

import { handleResumeQuery } from '../../controllers/nl-query.controller.js';
import { WriteProposalSchema, agenticNlQueryApp } from '../query-graph.service.js';

const mockGetState = spyOn(agenticNlQueryApp, 'getState');
const mockInvoke = spyOn(agenticNlQueryApp, 'invoke').mockResolvedValue(undefined as any);

describe('Write Guardrail Integration Tests', () => {

    beforeEach(() => {
        mockGetState.mockReset();
        mockInvoke.mockReset();
        mockExecute.mockReset();
        mockPrisma.case.findUnique.mockReset();
    });

    it('1. Calling resume with a thread_id that was never interrupted fails cleanly', async () => {
        mockGetState.mockResolvedValueOnce({ next: [], values: { caseId: 'case-1' } } as any);

        const req = {
            params: { threadId: 'fake-thread' },
            body: { decision: 'approve' },
            session: { user: { id: 'u1', role: 'ADMIN', policeStationId: 'station-A' } },
            ip: '127.0.0.1'
        } as any;

        const res = {
            status: mock().mockReturnThis(),
            json: mock()
        } as any;

        try {
            await handleResumeQuery(req, res);
            expect(true).toBe(false);
        } catch (e: any) {
            expect(e.message).toContain('Thread is not waiting for approval');
        }
        expect(mockExecute).not.toHaveBeenCalled();
    });

    it('2. Calling resume twice with approve (double-approval) fails on second call', async () => {
        // First handleResumeQuery
        mockGetState.mockResolvedValueOnce({ next: ['someNode'], values: { caseId: 'case-1', userId: 'u1' } } as any);
        mockGetState.mockResolvedValueOnce({ next: ['someNode'], values: { caseId: 'case-1', userId: 'u1' } } as any);
        mockGetState.mockResolvedValueOnce({ next: [], values: { caseId: 'case-1', results: [], userId: 'u1' } } as any);
        
        mockPrisma.case.findUnique.mockResolvedValue({ policeStationId: 'station-A', classification: 'ROUTINE' } as any);

        const req = {
            params: { threadId: 'thread-1' },
            body: { decision: 'approve' },
            session: { user: { id: 'u1', role: 'SUPERVISOR', policeStationId: 'station-A' } },
            ip: '127.0.0.1'
        } as any;
        const res = { status: mock().mockReturnThis(), json: mock() } as any;

        await handleResumeQuery(req, res);
        expect(mockInvoke).toHaveBeenCalledTimes(1);

        mockGetState.mockResolvedValueOnce({ next: [], values: { caseId: 'case-1', userId: 'u1' } } as any);
        
        try {
            await handleResumeQuery(req, res);
            expect(true).toBe(false);
        } catch (e: any) {
            expect(e.message).toContain('Thread is not waiting for approval');
        }
        
        expect(mockInvoke).toHaveBeenCalledTimes(1);
    });

    it('3. Cross-case approval rejected at RBAC/station-scope layer', async () => {
        mockGetState.mockResolvedValueOnce({ next: ['someNode'], values: { caseId: 'case-1', userId: 'u2' } } as any);
        mockPrisma.case.findUnique.mockResolvedValueOnce({ policeStationId: 'station-A', classification: 'ROUTINE' } as any);

        const req = {
            params: { threadId: 'thread-1' },
            body: { decision: 'approve' },
            session: { user: { id: 'u2', role: 'INSPECTOR', policeStationId: 'station-B' } },
            ip: '127.0.0.1'
        } as any;
        const res = { status: mock().mockReturnThis(), json: mock() } as any;

        try {
            await handleResumeQuery(req, res);
            expect(true).toBe(false);
        } catch (e: any) {
            expect(e.message).toContain('No active case assignment found');
        }

        expect(mockInvoke).not.toHaveBeenCalled();
        expect(mockExecute).not.toHaveBeenCalled();
    });

    it('5. Proposal with empty reasoning is rejected at creation time (WriteProposalSchema)', () => {
        const payload = {
            type: 'LinkPersonToPerson',
            personAId: 'p1',
            personBId: 'p2',
            relationshipType: 'ASSOCIATED_WITH',
            reasoning: ''
        };

        const result = WriteProposalSchema.safeParse(payload);
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues[0].message || JSON.stringify(result.error)).toContain('Reasoning is required');
        }
    });
});

