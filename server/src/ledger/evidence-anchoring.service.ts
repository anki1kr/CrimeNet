/**
 * Evidence anchoring.
 *
 * A ledger that cannot be reached never blocks intake: an alert is raised, a retry is
 * queued for Inngest, and the caller carries on.
 */
import prisma from '../lib/db.js';
import { anchorOnLedger } from './ledger-client.service.js';
import { raiseSystemAlert } from '../insider/system-alert.js';
import { logger } from '../utils/logger.js';

/** Writes the hash to the ledger and keeps the reference. false: the ledger did not take it. */
async function writeAnchor(evidenceId: string, fileHash: string): Promise<boolean> {
  const result = await anchorOnLedger({
    type: 'EVIDENCE_HASH',
    resourceType: 'EvidenceFile',
    resourceId: evidenceId,
    payloadHash: fileHash,
  });
  if (!result) return false;

  if (result.status === 'tamper') {
    throw new Error(`TAMPER_DETECTED: evidenceId=${evidenceId} has a conflicting hash on the ledger`);
  }

  const anchor = await prisma.ledgerAnchor.create({
    data: {
      ledgerSeq: BigInt(result.seq),
      ledgerEntryId: result.id,
      resourceType: 'EvidenceFile',
      resourceId: evidenceId,
      anchorType: 'EVIDENCE_HASH',
    },
  });
  await prisma.evidenceFile.update({ where: { id: evidenceId }, data: { ledgerTxId: anchor.id } });
  return true;
}

export async function anchorEvidenceFile(evidenceId: string, fileHash: string): Promise<void> {
  if (await writeAnchor(evidenceId, fileHash)) return;

  // Neither of these may stop the file coming in, but a failure to write them is not silent.
  await raiseSystemAlert('LEDGER_ANCHOR_FAILURE', 'HIGH', evidenceId, {
    evidenceId,
    failedAt: new Date().toISOString(),
  }).catch((err) => logger.error(err, '[ledger] The failed anchor could not be raised as an alert'));
  await prisma.outboxEvent
    .create({ data: { topic: 'ledger.anchor.retry', payload: { resourceId: evidenceId, payloadHash: fileHash } } })
    .catch((err) => logger.error(err, '[ledger] The failed anchor could not be queued again'));
}

/** Throws while the ledger still will not take it, so that Inngest tries again. */
export async function retryEvidenceAnchor(evidenceId: string, fileHash: string): Promise<'anchored' | 'nothing-to-do'> {
  const file = await prisma.evidenceFile.findUnique({ where: { id: evidenceId }, select: { ledgerTxId: true } });
  if (!file || file.ledgerTxId) return 'nothing-to-do';
  if (!(await writeAnchor(evidenceId, fileHash))) throw new Error(`The ledger did not take the anchor of ${evidenceId}`);
  return 'anchored';
}
