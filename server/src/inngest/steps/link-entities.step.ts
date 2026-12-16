import prisma from '../../lib/db.js';
import { resolveExtractedPersons } from '../../services/entity-resolution.service.js';
import { requestGraphProjection } from '../../graph/request-projection.js';
import type { PersonRoleInCase } from '../../generated/prisma/enums.js';

/**
 * The extractor labels a person by the part they play when the text says so. Listed weakest
 * first: a name seen with two labels keeps the later one. A complainant is recorded as a
 * witness, the closest role the schema has that claims nothing against them.
 */
const PERSON_LABELS: ReadonlyArray<[string, PersonRoleInCase]> = [
  ['person', 'ASSOCIATE'],
  ['complainant', 'WITNESS'],
  ['witness', 'WITNESS'],
  ['victim', 'VICTIM'],
  ['accused', 'SUSPECT'],
];

export async function linkEntitiesStep(input: { evidenceFileId: string; caseId: string }) {
  const extractedEntities = await prisma.extractedEntity.findMany({
    where: {
      evidenceFileId: input.evidenceFileId,
      label: { in: PERSON_LABELS.map(([label]) => label) },
    },
    select: { text: true, normalized: true, label: true },
  });

  const rank = (label: string) => PERSON_LABELS.findIndex(([known]) => known === label);
  const named = new Map<string, { name: string; label: string }>();
  for (const entity of extractedEntities) {
    const name = (entity.normalized || entity.text).trim();
    const seen = named.get(name.toLowerCase());
    if (name && (!seen || rank(entity.label) > rank(seen.label))) {
      named.set(name.toLowerCase(), { name, label: entity.label });
    }
  }
  if (named.size === 0) return 0;

  const people = [...named.values()];
  const roles = new Map(people.map(({ name, label }) => [name, PERSON_LABELS[rank(label)]![1]]));
  const resolvedPersons = await resolveExtractedPersons(
    people.map((person) => person.name),
    input.caseId,
    input.evidenceFileId,
    roles,
  );
  if (resolvedPersons.length > 0) await requestGraphProjection([input.caseId]);
  return resolvedPersons.length;
}
