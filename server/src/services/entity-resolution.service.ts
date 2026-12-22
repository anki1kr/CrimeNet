import prisma from '../lib/db.js';
import type { PersonRoleInCase } from '../generated/prisma/enums.js';
import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';
import { isPhoneticMatch } from '../entity-resolution/phonetic-match.service.js';
import { metaphone } from 'metaphone';
import { getIndianNameVariantScore } from '../entity-resolution/name-variant-match.service.js';
import { transliterateIndicToLatin } from '../nlp/transliterate.service.js';

const TEXT_MATCH_THRESHOLDS = { high: 0.90, medium: 0.80 };
const PHONETIC_SENTINEL_SCORE = 0.75;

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

export async function resolveExtractedPersons(
  personNames: string[],
  caseId: string,
  evidenceFileId?: string,
  roles: ReadonlyMap<string, PersonRoleInCase> = new Map(),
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
        await tx.personEvidenceMention.upsert({
          where: { personId_evidenceFileId: { personId: newPerson.id, evidenceFileId } },
          create: { personId: newPerson.id, evidenceFileId },
          update: {},
        });
      }

      const existingPending = await tx.entityResolutionCandidate.findFirst({
        where: { sourcePersonId: newPerson.id, status: 'PENDING' }
      });
      
      if (existingPending) {
        resolvedPersons.push(newPerson);
        return; 
      }

      const candidates = await tx.$queryRaw<any[]>`
        SELECT id, "fullName", "nameNormalized", "phoneticKeyLat", "phoneticKeyIndic"
        FROM "person"
        WHERE id != ${newPerson.id}
          AND "mergedIntoId" IS NULL
          AND (
            "nameNormalized" % ${nameNormalized}
            OR "phoneticKeyLat" = ${phoneticKeyLat}
            OR "phoneticKeyIndic" = ${phoneticKeyIndic}
          )
        LIMIT 50
      `;

      let bestScore = 0;
      let bestCandidateId = null;
      let bestMethod = null;
      let tier = null;
      let explanation: any = null;

      for (const cand of candidates) {
        const fScore = getFuzzyScore(nameNormalized, cand.nameNormalized || '');
        let score = fScore;
        let method = 'FUZZY';
        
        if (score < TEXT_MATCH_THRESHOLDS.medium) {
          if (cand.phoneticKeyLat === phoneticKeyLat || cand.phoneticKeyIndic === phoneticKeyIndic) {
            score = PHONETIC_SENTINEL_SCORE;
            method = 'PHONETIC';
          }
        }

        const overlaps = await tx.personCase.count({
          where: { personId: cand.id, caseId }
        });
        
        if (overlaps > 0) {
          score = Math.min(score + 0.15, 1.0);
          if (method === 'PHONETIC' || score >= TEXT_MATCH_THRESHOLDS.medium) {
              method = 'SECONDARY_SIGNAL';
          }
        }

        if (score > bestScore && score >= PHONETIC_SENTINEL_SCORE) {
          bestScore = score;
          bestCandidateId = cand.id;
          bestMethod = method;
          tier = score >= 0.9 ? 'HIGH' : (score >= 0.8 ? 'MEDIUM' : 'LOW');
          explanation = {
            fuzzyScore: fScore,
            caseOverlap: overlaps > 0,
            finalScore: score
          };
        }
      }

      if (bestCandidateId) {
        await tx.entityResolutionCandidate.create({
          data: {
            entityType: 'PERSON',
            sourcePersonId: newPerson.id,
            candidatePersonId: bestCandidateId,
            matchMethod: bestMethod as any,
            confidenceScore: bestScore,
            status: 'PENDING',
            caseId,
            tier: tier as any,
            explanation
          }
        });
      }
      
      resolvedPersons.push(newPerson);
    });
  }

  return resolvedPersons;
}
