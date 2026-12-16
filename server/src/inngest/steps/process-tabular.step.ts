import prisma from '../../lib/db.js';

/**
 * A table is imported by an officer through `/api/evidence/:id/import/*`, which can also set the
 * type of a file uploaded without one. The job writes no rows, so it has nothing to fail on.
 */
export async function processTabularStep(input: { evidenceFileId: string; caseId: string; storageKey: string }) {
  const file = await prisma.evidenceFile.findUnique({
    where: { id: input.evidenceFileId },
    select: { sourceType: true },
  });
  if (!file) throw new Error('Evidence file not found');

  return { status: file.sourceType ? 'AWAITING_IMPORT_MAPPING' : 'AWAITING_CLASSIFICATION' };
}
