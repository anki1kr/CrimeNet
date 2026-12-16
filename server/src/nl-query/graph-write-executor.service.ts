import prisma from '../lib/db.js';
import { logAuditAction } from '../audit/audit.service.js';
import type { WriteProposal } from '../rag/state.js';
import { commitImport } from '../importers/import.service.js';
import { SourceReliabilityTier, AssociationType, OwnedAssetType } from '../generated/prisma/client.js';
import { AppError } from '../types/app-error.js';

/** Nothing is written, projected or audited as a write when the link is already on record. */
const alreadyRecorded = (relationshipType: string) => ({ relationshipType, alreadyRecorded: true as const });

export async function executeGraphWriteProposal(proposal: WriteProposal, approvedByUserId: string, caseId: string) {
    if (proposal.type === 'LinkPersonToEvidence') {
        const p = await prisma.personCase.findFirst({ where: { personId: proposal.personId, caseId } });
        if (!p) throw AppError.badRequest(400, `Validation failed: Person ${proposal.personId} does not belong to case ${caseId} or does not exist.`);
        const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
        if (!e) throw AppError.badRequest(400, `Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);

        const mention = await prisma.personEvidenceMention.findFirst({
            where: { personId: proposal.personId, evidenceFileId: proposal.evidenceFileId },
        });
        if (mention) return alreadyRecorded(proposal.relationshipType);

        // Persist the mention to Postgres so it can be re-projected
        await prisma.personEvidenceMention.create({
            data: {
                personId: proposal.personId,
                evidenceFileId: proposal.evidenceFileId,
                confidence: 1.0,
            }
        });

        // Let outbox handle graph projection
        const outbox = await prisma.outboxEvent.create({
            data: {
                topic: 'graph.project',
                payload: { proposal, approvedByUserId, caseId }
            }
        });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceType: 'graph',
            resourceId: caseId,
            caseId,
            metadata: { proposal, outboxId: outbox.id },
        });

        return { relationshipType: proposal.relationshipType };

    } else if (proposal.type === 'LinkPersonToPerson') {
        const pA = await prisma.personCase.findFirst({ where: { personId: proposal.personAId, caseId } });
        if (!pA) throw AppError.badRequest(400, `Validation failed: Person A ${proposal.personAId} does not belong to case ${caseId} or does not exist.`);
        const pB = await prisma.personCase.findFirst({ where: { personId: proposal.personBId, caseId } });
        if (!pB) throw AppError.badRequest(400, `Validation failed: Person B ${proposal.personBId} does not belong to case ${caseId} or does not exist.`);

        if (proposal.relationshipType === 'CO_OCCURRED_WITH') {
            await prisma.coOccurrence.create({
                data: {
                    caseId,
                    personAId: proposal.personAId,
                    personBId: proposal.personBId,
                    reliability: SourceReliabilityTier.CORROBORATED,
                    confidenceScore: 1.0,
                    occurredAt: new Date(),
                }
            });
        } else if (proposal.relationshipType === 'ASSOCIATED_WITH') {
            const pAFull = await prisma.person.findUnique({ where: { id: proposal.personAId } });
            const pBFull = await prisma.person.findUnique({ where: { id: proposal.personBId } });
            if (pAFull?.isMinor || pBFull?.isMinor) {
                throw AppError.badRequest(400, 'Validation failed: Minors cannot be linked via automatic associate edges.');
            }
            // Associates are recorded once, whichever of the two was named first.
            const known = await prisma.familyOrAssociate.findFirst({
                where: {
                    associationType: 'ASSOCIATE',
                    OR: [
                        { personAId: proposal.personAId, personBId: proposal.personBId },
                        { personAId: proposal.personBId, personBId: proposal.personAId },
                    ],
                },
            });
            if (known) return alreadyRecorded(proposal.relationshipType);
            await prisma.familyOrAssociate.create({
                data: {
                    personAId: proposal.personAId,
                    personBId: proposal.personBId,
                    associationType: 'ASSOCIATE',
                    confidenceScore: 0.8,
                    sourceEvidenceId: null
                }
            });
        } else {
            throw AppError.badRequest(400, 'Invalid relationshipType for LinkPersonToPerson');
        }

        await prisma.outboxEvent.create({
            data: {
                topic: 'graph.project',
                payload: { proposal, approvedByUserId, caseId }
            }
        });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceType: 'graph',
            resourceId: caseId,
            caseId,
            metadata: { proposal },
        });

        return { relationshipType: proposal.relationshipType };

    } else if (proposal.type === 'LinkPersonToAsset') {
        const p = await prisma.personCase.findFirst({ where: { personId: proposal.personId, caseId } });
        if (!p) throw AppError.badRequest(400, `Validation failed: Person ${proposal.personId} does not belong to case ${caseId} or does not exist.`);

        let assetType: OwnedAssetType;
        let phoneId, vehicleId, bankAccountId;

        if (proposal.assetType === 'Phone') {
            assetType = OwnedAssetType.PHONE;
            phoneId = proposal.assetId;
        } else if (proposal.assetType === 'Vehicle') {
            assetType = OwnedAssetType.VEHICLE;
            vehicleId = proposal.assetId;
        } else {
            assetType = OwnedAssetType.BANK_ACCOUNT;
            bankAccountId = proposal.assetId;
        }

        // The unique index cannot stop repeats here: the unused asset columns are NULL.
        const held = await prisma.ownership.findFirst({
            where: {
                personId: proposal.personId,
                assetType,
                phoneId: phoneId ?? null,
                vehicleId: vehicleId ?? null,
                bankAccountId: bankAccountId ?? null,
            },
        });
        if (held?.confirmed) return alreadyRecorded('OWNS');
        const confirmed = { reliability: SourceReliabilityTier.CORROBORATED, confidenceScore: 1.0, confirmed: true };
        if (held) {
            await prisma.ownership.update({ where: { id: held.id }, data: confirmed });
        } else {
            await prisma.ownership.create({
                data: { personId: proposal.personId, assetType, phoneId, vehicleId, bankAccountId, ...confirmed },
            });
        }

        await prisma.outboxEvent.create({
            data: {
                topic: 'graph.project',
                payload: { proposal, approvedByUserId, caseId }
            }
        });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceType: 'graph',
            resourceId: caseId,
            caseId,
            metadata: { proposal },
        });

        return { relationshipType: 'OWNS' };

    } else if (proposal.type === 'ImportCsv') {
        const e = await prisma.evidenceFile.findFirst({ where: { id: proposal.evidenceFileId, caseId } });
        if (!e) throw AppError.badRequest(400, `Validation failed: EvidenceFile ${proposal.evidenceFileId} does not belong to case ${caseId} or does not exist.`);
        
        // Who holds the account cannot be told from a conversation, and no statement imports without it.
        if (proposal.format === 'TRANSACTION') {
          throw AppError.unprocessable(422, 'Import a bank statement from the case screen, where the account holder is chosen.');
        }
        let result = await commitImport(proposal.evidenceFileId, undefined, null, approvedByUserId);
        
        await prisma.outboxEvent.create({
            data: {
                topic: 'graph.project',
                payload: { proposal, approvedByUserId, caseId }
            }
        });

        await logAuditAction({
            userId: approvedByUserId,
            action: 'GRAPH_WRITE',
            resourceId: caseId,
            resourceType: 'case',
            caseId,
            metadata: { proposal, result }
        });
        
        return result;
    }
    
    throw AppError.badRequest(400, 'Unknown proposal type');
}
