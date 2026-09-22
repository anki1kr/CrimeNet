import prisma from '../../lib/db.js';
import { downloadAsBuffer } from '../../storage/object-store.js';

export async function processTabularStep(input: { evidenceFileId: string; caseId: string; storageKey: string }) {
  const fileRecord = await prisma.evidenceFile.findUnique({
    where: { id: input.evidenceFileId },
    select: { sourceType: true }
  });

  if (!fileRecord?.sourceType) {
    throw new Error('Tabular pipeline requires a valid sourceType (CDR or BANK_STATEMENT)');
  }

  const buffer = await downloadAsBuffer(input.storageKey);

  if (fileRecord.sourceType === 'CDR') {
    const { importCdrFile } = await import('../../services/cdr-import.service.js');
    return await importCdrFile(buffer, input.caseId, input.evidenceFileId);
  } else if (fileRecord.sourceType === 'BANK_STATEMENT') {
    const { importTransactionFile } = await import('../../services/transaction-import.service.js');
    return await importTransactionFile(buffer, input.caseId, input.evidenceFileId);
  }

  throw new Error(`Unsupported tabular sourceType: ${fileRecord.sourceType}`);
}
