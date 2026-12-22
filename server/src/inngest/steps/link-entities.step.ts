import prisma from '../../lib/db.js';
import { resolveExtractedPersons } from '../../services/entity-resolution.service.js';
import { linkKnownOwners } from '../../entity-resolution/known-owners.service.js';
import { worthOf, type FileType } from '../../entity-resolution/source-worth.js';
import { suggestMatches } from '../../entity-resolution/suggest-matches.service.js';
import { requestGraphProjection } from '../../graph/request-projection.js';
import type { Party } from '../../parsers/doc/extract-parties.js';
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

/** What the form itself says: the text of each "accused" field, and the people it has a name field for. */
async function formFields(evidenceFileId: string): Promise<{ accused: string[]; informants: string[]; names: string[]; file: FileType | null }> {
  const chunks = await prisma.caseNarrativeEmbedding.findMany({
    where: { evidenceFileId },
    select: { recognizedFields: true, evidenceFile: { select: { sourceType: true, suggestedSourceType: true } } },
  });
  const fields = chunks.map((chunk) => chunk.recognizedFields as { accusedParticulars?: { value?: string }; informant?: { value?: string }; parties?: Party[] } | null);
  return {
    accused: fields.flatMap((field) => field?.accusedParticulars?.value?.toLowerCase() ?? []),
    informants: fields.flatMap((field) => field?.informant?.value?.toLowerCase() ?? []),
    names: fields.flatMap((field) => field?.parties?.map((party) => party.name) ?? []),
    file: chunks[0]?.evidenceFile ?? null,
  };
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
  // A name in a labelled field is a person whether or not the extractor noticed it.
  const { accused, informants, names, file } = await formFields(input.evidenceFileId);
  for (const name of names) {
    if (!named.has(name.toLowerCase())) named.set(name.toLowerCase(), { name, label: 'person' });
  }
  // The complainant's field begins with their own name; a father's may follow it.
  for (const person of named.values()) {
    const complained = informants.some((field) => field.startsWith(person.name.toLowerCase()));
    if (complained && person.label === 'person') person.label = 'complainant';
  }
  if (named.size === 0) return 0;

  const people = [...named.values()];
  const roles = new Map(
    people.map(({ name, label }) => {
      const statedByFile = accused.some((field) => field.includes(name.toLowerCase()));
      return [name, statedByFile ? ('SUSPECT' as const) : PERSON_LABELS[rank(label)]![1]];
    }),
  );
  const inField = new Set(names.map((name) => name.toLowerCase()));
  const confidence = new Map(
    people.map(({ name }) => [name, worthOf(file, inField.has(name.toLowerCase()) ? 'field' : 'prose').confidenceScore]),
  );
  const resolvedPersons = await resolveExtractedPersons(
    people.map((person) => person.name),
    input.caseId,
    input.evidenceFileId,
    roles,
    confidence,
  );
  await linkKnownOwners(input.caseId);
  await suggestMatches(input.caseId, resolvedPersons.map((person) => person.id));
  if (resolvedPersons.length > 0) await requestGraphProjection([input.caseId]);
  return resolvedPersons.length;
}
