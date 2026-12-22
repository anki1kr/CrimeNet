import prisma from '../lib/db.js';
import type { PersonRoleInCase } from '../generated/prisma/enums.js';
import { metaphone } from 'metaphone';
import { transliterateIndicToLatin } from '../nlp/transliterate.service.js';

export function stripHonorifics(name: string): string {
  let cleaned = name.replace(/\b(?:Shri|Smt|Mohd|Sardar|Dr|Mr|Mrs|Ms)\b\.?/gi, '').trim();
  const aliasMatch = cleaned.match(/^(.*?)\s+(?:S\/o|D\/o|W\/o|R\/o|alias|aka)\s+/i);
  if (aliasMatch && aliasMatch[1]) {
    cleaned = aliasMatch[1];
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

/** The form of a name people are matched by: Latin letters, no titles, lower case. */
export async function nameKey(name: string): Promise<string> {
  return stripHonorifics(await transliterateIndicToLatin(name.trim())).toLowerCase();
}

export function generateIndicPhoneticKey(name: string): string {
  if (!name) return '';
  let key = name.toLowerCase();
  key = key.replace(/w/g, 'v');
  key = key.replace(/sh/g, 's').replace(/ś/g, 's').replace(/ṣ/g, 's');
  key = key.replace(/([bcdgjktp])h/g, '$1');
  key = key.replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/aa/g, 'a');
  key = key.replace(/([a-z])\1+/g, '$1');
  return key;
}

/** For a caller that does not say where it read the name. */
const UNSURE = 0.5;

/**
 * Records the people named in a file on the case, one record per name. Who may be the same person as
 * somebody already known is worked out afterwards, by `suggestMatches`.
 */
export async function resolveExtractedPersons(
  personNames: string[],
  caseId: string,
  evidenceFileId?: string,
  roles: ReadonlyMap<string, PersonRoleInCase> = new Map(),
  /** How sure the file makes us of each name, 0 to 1. */
  confidence: ReadonlyMap<string, number> = new Map(),
) {
  if (!personNames || personNames.length === 0) return [];
  
  const resolvedPersons: any[] = [];
  const uniqueNames = Array.from(new Set(personNames.map((n) => n.trim()))).filter(Boolean);
  if (uniqueNames.length === 0) return resolvedPersons;

  for (const rawName of uniqueNames) {
    const transliterated = await transliterateIndicToLatin(rawName);
    const cleaned = stripHonorifics(transliterated);
    if (!cleaned) continue;

    const nameNormalized = cleaned.toLowerCase();
    const phoneticKeyLat = metaphone(cleaned);
    const phoneticKeyIndic = generateIndicPhoneticKey(cleaned);

    const role = roles.get(rawName) ?? 'ASSOCIATE';

    await prisma.$transaction(async (tx) => {
      // Two files read at once can name the same person; without this each would add its own record.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`people-named:${caseId}`}))`;
      let newPerson = await tx.person.findFirst({
        where: {
          nameNormalized,
          caseLinks: { some: { caseId } }
        }
      });

      if (!newPerson) {
        newPerson = await tx.person.create({
          data: {
            fullName: rawName,
            nameNormalized,
            phoneticKeyLat,
            phoneticKeyIndic,
            status: 'UNIDENTIFIED',
            // Named by the extractor from a document; no officer has confirmed who this is.
            ...(evidenceFileId ? { identitySource: 'FIR_INFERRED' as const } : {}),
            caseLinks: {
              create: {
                caseId,
                role
              }
            }
          }
        });
      } else if (role !== 'ASSOCIATE') {
        await tx.personCase.upsert({
          where: { personId_caseId_role: { personId: newPerson.id, caseId, role } },
          create: { personId: newPerson.id, caseId, role },
          update: {},
        });
      }

      // Where the name came from, so an officer can check it against the page.
      if (evidenceFileId) {
        const mention = { personId: newPerson.id, evidenceFileId };
        const sure = confidence.get(rawName) ?? UNSURE;
        await tx.personEvidenceMention.upsert({
          where: { personId_evidenceFileId: mention },
          create: { ...mention, confidence: sure },
          update: {},
        });
        // The same person can be in a field and in the text of one file; the better reading stands.
        await tx.personEvidenceMention.updateMany({
          where: { ...mention, confidence: { lt: sure } },
          data: { confidence: sure },
        });
      }

      resolvedPersons.push(newPerson);
    });
  }

  return resolvedPersons;
}
