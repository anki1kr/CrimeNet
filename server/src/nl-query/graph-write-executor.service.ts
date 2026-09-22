import neo4jDriver from '../graph/neo4j.client.js';
import prisma from '../lib/db.js';
import { logAuditAction } from '../audit/audit.service.js';
import type { WriteProposal } from './query-graph.service.js';
import { downloadAsBuffer } from '../storage/object-store.js';
import { importCdrFile } from '../services/cdr-import.service.js';
import { importTransactionFile } from '../services/transaction-import.service.js';

async function validatePostgresCaseLinks(proposal: WriteProposal, caseId: string) {
    if (proposal.type === 'LinkPersonToEvidence') {
        const p = await prisma.personCase.findFirst({ where: { personId: proposal.personId, caseId } });
        if (!p) throw new Error(`Validation failed: Person ${proposal.personId} does not belong to case ${caseId} or does not exist.`);
        const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
        if (!e) throw new Error(`Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);
    } else if (proposal.type === 'LinkPersonToPerson') {
        const pA = await prisma.personCase.findFirst({ where: { personId: proposal.personAId, caseId } });
        if (!pA) throw new Error(`Validation failed: Person A ${proposal.personAId} does not belong to case ${caseId} or does not exist.`);
        const pB = await prisma.personCase.findFirst({ where: { personId: proposal.personBId, caseId } });
        if (!pB) throw new Error(`Validation failed: Person B ${proposal.personBId} does not belong to case ${caseId} or does not exist.`);
    } else if (proposal.type === 'LinkPersonToAsset') {
        const p = await prisma.personCase.findFirst({ where: { personId: proposal.personId, caseId } });
        if (!p) throw new Error(`Validation failed: Person ${proposal.personId} does not belong to case ${caseId} or does not exist.`);
    }
}

async function executeLinkPersonToEvidence(proposal: Extract<WriteProposal, { type: 'LinkPersonToEvidence' }>, approvedByUserId: string, caseId: string) {
    // Defense-in-depth: Ensure relationshipType is a valid Cypher identifier to prevent injection
    // even if Zod validation is bypassed or extended unsafely.
    if (!/^[A-Z_]+$/.test(proposal.relationshipType)) {
        throw new Error('Invalid relationship type format');
    }

    const session = neo4jDriver.session();
    try {
        const result = await session.executeWrite(async (tx) => {
            // Note: Since EvidenceFile nodes may not inherently exist in Neo4j (only in Postgres),
            // and Neo4j nodes might not have caseId property natively stored on them, we still write
            // the query exactly as specified for defense-in-depth where properties exist,
            // while Postgres already guaranteed their existence above.
            // Wait, if we use MATCH and they don't exist, it won't MERGE.
            // "validating that personId/evidenceFileId/etc. actually resolve to existing nodes of the expected label"
            const query = `
                MATCH (p:Person {id: $personId}), (e:EvidenceFile {id: $evidenceFileId})
                WHERE p.caseId = $caseId AND e.caseId = $caseId
                MERGE (p)-[r:\`${proposal.relationshipType}\`]->(e)
                SET r.createdAt = datetime(), 
                    r.approvedBy = $approvedByUserId, 
                    r.proposalReasoning = $reasoning
                RETURN type(r) AS relType, r.approvedBy AS approvedBy, r.proposalReasoning AS reasoning
            `;
            const res = await tx.run(query, {
                personId: proposal.personId,
                evidenceFileId: proposal.evidenceFileId,
                approvedByUserId,
                reasoning: proposal.reasoning,
                caseId
            });
            if (res.records.length === 0) {
                throw new Error('Neo4j execution failed: Target nodes (Person or EvidenceFile) do not exist in the graph.');
            }
            return res.records[0];
        }, { timeout: 5000 });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceType: 'graph',
            resourceId: caseId,
            metadata: { proposal, result: { relationshipType: proposal.relationshipType } },
        });

        return result;
    } finally {
        await session.close();
    }
}

async function executeLinkPersonToPerson(proposal: Extract<WriteProposal, { type: 'LinkPersonToPerson' }>, approvedByUserId: string, caseId: string) {
    // Defense-in-depth: Ensure relationshipType is a valid Cypher identifier to prevent injection
    // even if Zod validation is bypassed or extended unsafely.
    if (!/^[A-Z_]+$/.test(proposal.relationshipType)) {
        throw new Error('Invalid relationship type format');
    }

    const session = neo4jDriver.session();
    try {
        const result = await session.executeWrite(async (tx) => {
            const query = `
                MATCH (pA:Person {id: $personAId}), (pB:Person {id: $personBId})
                WHERE pA.caseId = $caseId AND pB.caseId = $caseId
                MERGE (pA)-[r:\`${proposal.relationshipType}\`]->(pB)
                SET r.createdAt = datetime(), 
                    r.approvedBy = $approvedByUserId, 
                    r.proposalReasoning = $reasoning
                RETURN type(r) AS relType, r.approvedBy AS approvedBy, r.proposalReasoning AS reasoning
            `;
            const res = await tx.run(query, {
                personAId: proposal.personAId,
                personBId: proposal.personBId,
                approvedByUserId,
                reasoning: proposal.reasoning,
                caseId
            });
            if (res.records.length === 0) {
                throw new Error('Neo4j execution failed: Target nodes (Person A or Person B) do not exist in the graph.');
            }
            return res.records[0];
        }, { timeout: 5000 });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceType: 'graph',
            resourceId: caseId,
            metadata: { proposal, result: { relationshipType: proposal.relationshipType } },
        });

        return result;
    } finally {
        await session.close();
    }
}

async function executeLinkPersonToAsset(proposal: Extract<WriteProposal, { type: 'LinkPersonToAsset' }>, approvedByUserId: string, caseId: string) {
    // Defense-in-depth: Ensure assetType is a valid Cypher identifier to prevent injection
    // even if Zod validation is bypassed or extended unsafely.
    if (!/^[a-zA-Z0-9_]+$/.test(proposal.assetType)) {
        throw new Error('Invalid asset type format');
    }

    const session = neo4jDriver.session();
    try {
        const result = await session.executeWrite(async (tx) => {
            const query = `
                MATCH (p:Person {id: $personId}), (a:\`${proposal.assetType}\` {id: $assetId})
                WHERE p.caseId = $caseId AND a.caseId = $caseId
                MERGE (p)-[r:OWNS]->(a)
                SET r.createdAt = datetime(), 
                    r.approvedBy = $approvedByUserId, 
                    r.proposalReasoning = $reasoning
                RETURN type(r) AS relType, r.approvedBy AS approvedBy, r.proposalReasoning AS reasoning
            `;
            const res = await tx.run(query, {
                personId: proposal.personId,
                assetId: proposal.assetId,
                approvedByUserId,
                reasoning: proposal.reasoning,
                caseId
            });
            if (res.records.length === 0) {
                throw new Error('Neo4j execution failed: Target nodes (Person or Asset) do not exist in the graph.');
            }
            return res.records[0];
        }, { timeout: 5000 });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceType: 'graph',
            resourceId: caseId,
            metadata: { proposal, result: { relationshipType: 'OWNS' } },
        });

        return result;
    } finally {
        await session.close();
    }
}


async function executeImportCsv(proposal: Extract<WriteProposal, { type: 'ImportCsv' }>, approvedByUserId: string, caseId: string) {
    const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
    if (!e) throw new Error(`Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);
    
    const buffer = await downloadAsBuffer(e.storageKey);
    let result;
    
    if (proposal.format === 'CDR') {
        result = await importCdrFile(buffer, caseId, proposal.evidenceFileId, undefined);
    } else {
        result = await importTransactionFile(buffer, caseId, proposal.evidenceFileId, undefined);
    }
    
    await logAuditAction({
        userId: approvedByUserId,
        action: 'GRAPH_WRITE',
        resourceType: 'case',
        resourceId: caseId,
        metadata: { proposal, result },
    });
    
    return result;
}

export async function executeGraphWriteProposal(proposal: WriteProposal, approvedByUserId: string, caseId: string) {
    if (proposal.type !== 'ImportCsv') {
        await validatePostgresCaseLinks(proposal, caseId);
    }
    
    if (proposal.type === 'LinkPersonToEvidence') {
        return await executeLinkPersonToEvidence(proposal, approvedByUserId, caseId);
    } else if (proposal.type === 'LinkPersonToPerson') {
        return await executeLinkPersonToPerson(proposal, approvedByUserId, caseId);
    } else if (proposal.type === 'LinkPersonToAsset') {
        return await executeLinkPersonToAsset(proposal, approvedByUserId, caseId);
    } else if (proposal.type === 'ImportCsv') {
        return await executeImportCsv(proposal, approvedByUserId, caseId);
    }
    throw new Error('Unknown proposal type');
}
