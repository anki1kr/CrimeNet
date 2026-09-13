import prisma from '../lib/db.js';
import { anchorHashOnLedger } from './ledger-client.service.js';

/**
 * Called at the end of the ingestion pipeline.
 * Anchors the file hash on the blockchain and saves the txId.
 */
export async function anchorEvidenceFile(evidenceId: string, fileHash: string): Promise<string> {
  // Anchor on the ledger
  const txId = await anchorHashOnLedger('EvidenceFile', evidenceId, fileHash, 'EVIDENCE');
  
  // Stamp the ledgerTxId back into the Postgres record
  await prisma.evidenceFile.update({
    where: { id: evidenceId },
    data: { ledgerTxId: txId },
  });
  
  return txId;
}
