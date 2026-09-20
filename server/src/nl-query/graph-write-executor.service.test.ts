// @ts-nocheck
import { describe, it, expect, mock, spyOn, beforeEach } from 'bun:test';

const mockTx = {
    run: mock(() => Promise.resolve({ records: [{ get: () => 'test' }] }))
};

const mockSession = {
    executeWrite: mock((fn) => fn(mockTx)),
    close: mock(() => Promise.resolve())
};

const mockNeo4jDriver = {
    session: mock(() => mockSession)
};

mock.module('../graph/neo4j.client.js', () => ({
    default: mockNeo4jDriver
}));

const mockPrisma = {
    personCase: {
        findFirst: mock(() => Promise.resolve(null))
    },
    evidenceFile: {
        findFirst: mock(() => Promise.resolve(null))
    }
};

mock.module('../lib/db.js', () => ({
    default: mockPrisma
}));

const mockAuditService = {
    logAuditAction: mock(() => Promise.resolve())
};

mock.module('../audit/audit.service.js', () => mockAuditService);

import { executeGraphWriteProposal } from './graph-write-executor.service.js';

describe('graph-write-executor', () => {
    beforeEach(() => {
        mockTx.run.mockClear();
        mockSession.executeWrite.mockClear();
        mockNeo4jDriver.session.mockClear();
        mockPrisma.personCase.findFirst.mockClear();
        mockPrisma.evidenceFile.findFirst.mockClear();
        mockAuditService.logAuditAction.mockClear();
    });

    it('fails cleanly if entities do not exist in Postgres', async () => {
        mockPrisma.personCase.findFirst.mockResolvedValue(null);
        
        let err: any;
        try {
            await executeGraphWriteProposal({
                type: 'LinkPersonToEvidence',
                personId: 'p-1',
                evidenceFileId: 'e-1',
                relationshipType: 'MENTIONED_IN',
                reasoning: 'test'
            }, 'user-1', 'case-1');
        } catch (e) {
            err = e;
        }

        expect(err).toBeDefined();
        expect(err.message).toContain('Validation failed: Person p-1 does not belong to case case-1 or does not exist');
    });

    it('fails cleanly if Neo4j MATCH returns no rows', async () => {
        mockPrisma.personCase.findFirst.mockResolvedValue({ id: 'pc-1' } as any);
        mockPrisma.evidenceFile.findFirst.mockResolvedValue({ id: 'ef-1' } as any);
        mockTx.run.mockResolvedValueOnce({ records: [] }); // Neo4j missing

        let err: any;
        try {
            await executeGraphWriteProposal({
                type: 'LinkPersonToEvidence',
                personId: 'p-1',
                evidenceFileId: 'e-1',
                relationshipType: 'MENTIONED_IN',
                reasoning: 'test'
            }, 'user-1', 'case-1');
        } catch (e) {
            err = e;
        }

        expect(err).toBeDefined();
        expect(err.message).toContain('Neo4j execution failed: Target nodes (Person or EvidenceFile) do not exist in the graph.');
    });

    it('executes LinkPersonToEvidence with MERGE and parameterized Cypher', async () => {
        mockPrisma.personCase.findFirst.mockResolvedValue({ id: 'pc-1' } as any);
        mockPrisma.evidenceFile.findFirst.mockResolvedValue({ id: 'ef-1' } as any);
        mockTx.run.mockResolvedValueOnce({ records: [{ get: () => 'MENTIONED_IN' }] });

        await executeGraphWriteProposal({
            type: 'LinkPersonToEvidence',
            personId: 'p-1',
            evidenceFileId: 'e-1',
            relationshipType: 'MENTIONED_IN',
            reasoning: 'reason'
        }, 'user-1', 'case-1');

        expect(mockTx.run).toHaveBeenCalledTimes(1);
        const args = mockTx.run.mock.calls[0] as any[];
        const query = args![0] as string;
        const params = args![1];

        // Should use MERGE
        expect(query).toContain('MERGE (p)-[r:`MENTIONED_IN`]->(e)');
        expect(query).not.toContain('CREATE');
        
        // Should validate caseId in Neo4j
        expect(query).toContain('WHERE p.caseId = $caseId AND e.caseId = $caseId');
        
        // Should use parameters
        expect(params!.personId).toBe('p-1');
        expect(params!.evidenceFileId).toBe('e-1');
        expect(params!.approvedByUserId).toBe('user-1');
        expect(params!.caseId).toBe('case-1');
        
        // Should log audit
        expect(mockAuditService.logAuditAction).toHaveBeenCalledTimes(1);
    });

    it('executes LinkPersonToPerson with MERGE', async () => {
        mockPrisma.personCase.findFirst.mockResolvedValue({ id: 'pc-1' } as any);
        mockTx.run.mockResolvedValueOnce({ records: [{ get: () => 'ASSOCIATED_WITH' }] });

        await executeGraphWriteProposal({
            type: 'LinkPersonToPerson',
            personAId: 'p-1',
            personBId: 'p-2',
            relationshipType: 'ASSOCIATED_WITH',
            reasoning: 'reason'
        } as any, 'user-1', 'case-1');

        expect(mockTx.run).toHaveBeenCalledTimes(1);
        const args = mockTx.run.mock.calls[0] as any[] as any[];
        expect(args![0]).toContain('MERGE (pA)-[r:`ASSOCIATED_WITH`]->(pB)');
    });

    it('executes LinkPersonToAsset with MERGE', async () => {
        mockPrisma.personCase.findFirst.mockResolvedValue({ id: 'pc-1' } as any);
        mockTx.run.mockResolvedValueOnce({ records: [{ get: () => 'OWNS' }] });

        await executeGraphWriteProposal({
            type: 'LinkPersonToAsset',
            personId: 'p-1',
            assetId: 'a-1',
            assetType: 'Phone',
            reasoning: 'reason'
        } as any, 'user-1', 'case-1');

        expect(mockTx.run).toHaveBeenCalledTimes(1);
        const args = mockTx.run.mock.calls[0] as any[] as any[];
        expect(args![0]).toContain('MERGE (p)-[r:OWNS]->(a)');
        expect(args![0]).toContain('MATCH (p:Person {id: $personId}), (a:`Phone` {id: $assetId})');
    });
});

