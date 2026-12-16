import prisma from '../../lib/db.js';
import { resolveExtractedPersons } from '../../services/entity-resolution.service.js';
import { requestGraphProjection } from '../../graph/request-projection.js';
import type { PersonRoleInCase } from '../../generated/prisma/enums.js';

/**
 * The extractor labels a person by the part they play when the text says so. Listed weakest
 * first: a name seen with two labels keeps the later one. A complainant is recorded as a
 * witness, the closest role the schema has that claims nothing against them.
 *
 * "accused" is a model's guess from the wording, and a guess must not mark anyone a suspect.
 * That role is given only where the file itself names the person in its accused field.
 */
const PERSON_LABELS: ReadonlyArray<[string, PersonRoleInCase]> = [
  ['person', 'ASSOCIATE'],
  ['complainant', 'WITNESS'],
  ['witness', 'WITNESS'],
  ['victim', 'VICTIM'],
  ['accused', 'ASSOCIATE'],
];

/** The text of each "accused" field the reader found in the file. */
async function accusedFields(evidenceFileId: string): Promise<string[]> {
  const chunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { evidenceFileId },
    select: { recognizedFields: true },
  });
  return chunks.flatMap((chunk) => {
    const value = (chunk.recognizedFields as { accusedParticulars?: { value?: string } } | null)?.accusedParticulars?.value;
    return value ? [value.toLowerCase()] : [];
  });
}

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
  const accused = await accusedFields(input.evidenceFileId);
  const roles = new Map(
    people.map(({ name, label }) => {
      const statedByFile = accused.some((field) => field.includes(name.toLowerCase()));
      return [name, statedByFile ? ('SUSPECT' as const) : PERSON_LABELS[rank(label)]![1]];
    }),
  );
  const resolvedPersons = await resolveExtractedPersons(
    people.map((person) => person.name),
    input.caseId,
    input.evidenceFileId,
    roles,
  );
  if (resolvedPersons.length > 0) await requestGraphProjection([input.caseId]);
  return resolvedPersons.length;
}
