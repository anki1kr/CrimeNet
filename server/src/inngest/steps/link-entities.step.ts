import prisma from '../../lib/db.js';
import { resolveExtractedPersons } from '../../services/entity-resolution.service.js';

export async function linkEntitiesStep(input: { evidenceFileId: string; caseId: string }) {
  const extractedEntities = await prisma.extractedEntity.findMany({
    where: { 
      evidenceFileId: input.evidenceFileId,
      label: 'person'
    },
    select: { text: true, normalized: true }
  });

  const allPersonNames = new Set<string>();

  for (const e of extractedEntities) {
    allPersonNames.add(e.normalized || e.text);
  }

  if (allPersonNames.size === 0) return 0;

  const resolvedPersons = await resolveExtractedPersons(Array.from(allPersonNames), input.caseId, input.evidenceFileId);
  return resolvedPersons.length;
}
