/**
 * Evidence anchoring service — fire-and-forget.
 *
 * An anchor failure NEVER blocks intake. If anchoring fails:
 * 1. A SYSTEM SecurityAlert is raised in the database.
 * 2. An OutboxEvent is queued for Inngest retry.
 * 3. The caller proceeds normally.
 */
import prisma from '../lib/db.js';
import { anchorOnLedger } from './ledger-client.service.js';
import { logAuditAction } from '../audit/audit.service.js';

export async function anchorEvidenceFile(
  evidenceId: string,
  fileHash: string,
): Promise<void> {
  const result = await anchorOnLedger({
    type: 'EVIDENCE_HASH',
    resourceType: 'EvidenceFile',
    resourceId: evidenceId,
    payloadHash: fileHash,
  });

  if (!result) {
    // Anchor failed — raise alert and queue for retry via OutboxEvent
    await prisma.securityAlert.create({
      data: {
        userId: evidenceId, // Placeholder — securityAlert userId is required
        kind: 'LEDGER_ANCHOR_FAILURE',
        severity: 'HIGH',
        evidence: { evidenceId, fileHash, failedAt: new Date().toISOString() },
      },
    }).catch(() => {}); // Never block on alert creation

    await prisma.outboxEvent.create({
      data: {
        topic: 'ledger.anchor.retry',
        payload: { type: 'EVIDENCE_HASH', resourceType: 'EvidenceFile', resourceId: evidenceId, payloadHash: fileHash },
      },
    }).catch(() => {});
    return;
  }

  if (result.status === 'tamper') {
    throw new Error(`TAMPER_DETECTED: evidenceId=${evidenceId} has a conflicting hash on the ledger`);
  }

  // Store the ledger reference back on the EvidenceFile row
  const anchor = await prisma.ledgerAnchor.create({
    data: {
      ledgerSeq: BigInt(result.seq),
      ledgerEntryId: result.id,
      resourceType: 'EvidenceFile',
      resourceId: evidenceId,
      anchorType: 'EVIDENCE_HASH',
    },
  });

  await prisma.evidenceFile.update({
    where: { id: evidenceId },
    data: { ledgerTxId: anchor.id },
  });
}