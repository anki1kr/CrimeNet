import prisma from '../../lib/db.js';

export async function anchorOriginalStep(input: { evidenceFileId: string }) {
  const { anchorEvidenceFile } = await import('../../ledger/evidence-anchoring.service.js');
  
  const fileRecord = await prisma.evidenceFile.findUnique({
    where: { id: input.evidenceFileId },
    select: { sha256Hash: true }
  });
  
  if (!fileRecord?.sha256Hash) return null;
  
  const ledgerTxId = await anchorEvidenceFile(input.evidenceFileId, fileRecord.sha256Hash);
  
  await prisma.evidenceFile.update({
    where: { id: input.evidenceFileId },
    data: { ledgerTxId }
  });
  
  return ledgerTxId;
}
