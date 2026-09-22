import prisma from '../../lib/db.js';
import { commitImport } from '../../importers/import.service.js';

export async function processTabularStep(input: { evidenceFileId: string; caseId: string; storageKey: string }) {
  const fileRecord = await prisma.evidenceFile.findUnique({
    where: { id: input.evidenceFileId },
    select: { sourceType: true, importProfileId: true }
  });

  if (!fileRecord?.sourceType) {
    throw new Error('Tabular pipeline requires a valid sourceType (CDR or BANK_STATEMENT)');
  }

  // If importSummary is already set, or if we have an explicit pipeline step here.
  // Note: the task mentions "The chat 'ImportCsv' proposal uses the same two endpoints; nothing is written before commit."
  // So the Inngest pipeline for tabular files might just mark it ready for mapping, or run auto-commit if profile is known.
  // We'll leave a hook here.
  if (fileRecord.importProfileId) {
    // If a profile was pre-selected, we could auto-commit, but normally user drives this.
    // We'll just return for now as it's driven by the HTTP API.
    return { status: 'Awaiting human-in-the-loop import mapping via UI' };
  }
  
  return { status: 'Awaiting human-in-the-loop import mapping via UI' };
}
