import prisma from '../lib/db.js';
import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';
import { isPhoneticMatch } from '../entity-resolution/phonetic-match.service.js';
import { redactNonRelevantPii } from '../security/pii-redaction.service.js';
import { classifyConfidence, type ConfidenceThresholds } from '../entity-resolution/resolution-confidence.js';
import { metaphone } from 'metaphone';
import { getIndianNameVariantScore } from '../entity-resolution/name-variant-match.service.js';
import { getSecondarySignalBonus } from '../entity-resolution/secondary-signal.service.js';

/**
 * Threshold boundaries for text-based (Levenshtein fuzzy + Metaphone phonetic) name matching.
 * See entity-resolution/resolution-confidence.ts for why these differ from FACE_MATCH_THRESHOLDS.
 *
 * medium (0.80): minimum fuzzy score to accept a FUZZY candidate, and the gate for phonetic
 *               fallback (phonetic is only tried when no fuzzy match reaches this bar).
 * high   (0.90): above this the fuzzy match is strong enough to call HIGH confidence.
 *
 * The phonetic sentinel score (0.75) sits between LOW and MEDIUM — it signals a weaker-than-fuzzy
 * match that still crosses the candidate surface threshold.
 */
const TEXT_MATCH_THRESHOLDS: ConfidenceThresholds = { high: 0.90, medium: 0.80 };

/** Sentinel score assigned to phonetic-only matches (no fuzzy match reached MEDIUM). */
const PHONETIC_SENTINEL_SCORE = 0.75;

export async function resolveExtractedPersons(personNames: string[], caseId: string, evidenceFileId?: string) {
  if (!personNames || personNames.length === 0) return [];

  const resolvedPersons = [];

  // Deduplicate incoming names
  const uniqueNames = Array.from(new Set(personNames.map((n) => n.trim()))).filter(Boolean);
  if (uniqueNames.length === 0) return resolvedPersons;

  // 1. Fetch all existing persons to compare against.
  // Instead of an O(n^2) scan, we apply an in-memory metaphone prefix block.
  // TODO: Add a `metaphonePrefix` column to the schema and filter this via SQL once the table grows.
  const allExistingPersons = await prisma.person.findMany({
    where: { fullName: { not: null } },
    select: { id: true, fullName: true, aliases: true },
  });

  const existingPersonsWithMetaphone = allExistingPersons.map(p => ({
    ...p,
    metaphonePrefix: metaphone(p.fullName!).substring(0, 2)
  }));

  for (const name of uniqueNames) {
    // Check if an UNIDENTIFIED Person with this exact name already has a PENDING candidate.
    // NOTE: EntityResolutionCandidate does not currently store caseId, so we check globally
    // for this exact name. A natural follow-up is to add a corroboration count column
    // to EntityResolutionCandidate (or a related model) and increment it here.
    const existingPending = await prisma.entityResolutionCandidate.findFirst({
      where: {
        status: 'PENDING',
        sourcePerson: {
          fullName: name,
          status: 'UNIDENTIFIED'
        }
      },
      include: {
        sourcePerson: true
      }
    });

    if (existingPending) {
      // We already have a pending candidate for this exact raw name.
      // TODO: Increment corroboration count here once schema supports it.
      resolvedPersons.push(existingPending.sourcePerson);
      continue;
    }

    let bestMatch = null;
    let bestScore = 0;
    let matchedMethod: 'FUZZY' | 'PHONETIC' | null = null;
    const nameMetaphonePrefix = metaphone(name).substring(0, 2);

    // Blocking prefilter: only run full fuzzy/phonetic on candidates sharing the first 2 metaphone chars
    const candidatePool = existingPersonsWithMetaphone.filter(p => p.metaphonePrefix === nameMetaphonePrefix);

    for (const p of candidatePool) {
      if (!p.fullName) continue;

      // 1. Fuzzy Match
      const score = getFuzzyScore(name, p.fullName);
      if (score > TEXT_MATCH_THRESHOLDS.medium && score > bestScore) {
        bestScore = score;
        bestMatch = p;
        matchedMethod = 'FUZZY';
      }

      // 2. Indic Transliteration Variant Match — fallback when fuzzy doesn't reach MEDIUM
      if (bestScore < TEXT_MATCH_THRESHOLDS.medium) {
        const indicScore = getIndianNameVariantScore(name, p.fullName);
        if (indicScore > TEXT_MATCH_THRESHOLDS.medium && indicScore > bestScore) {
          bestScore = indicScore;
          bestMatch = p;
          matchedMethod = 'PHONETIC';
        }
      }

      // 3. Classic Phonetic Match — only considered when no fuzzy/indic match has already reached MEDIUM.
      if (isPhoneticMatch(name, p.fullName) && bestScore < TEXT_MATCH_THRESHOLDS.medium) {
        bestScore = PHONETIC_SENTINEL_SCORE; // Sentinel: weaker than fuzzy MEDIUM but still surfaced
        bestMatch = p;
        matchedMethod = 'PHONETIC';
      }
      
      // Also check aliases if needed, skipping for brevity unless requested.
      for (const alias of p.aliases) {
        const aliasScore = getFuzzyScore(name, alias);
        if (aliasScore > TEXT_MATCH_THRESHOLDS.medium && aliasScore > bestScore) {
          bestScore = aliasScore;
          bestMatch = p;
          matchedMethod = 'FUZZY';
        }
      }
    }

    // PII redaction is deliberately NOT applied here — "no existing DB match" means
    // "first mention," not "not case-relevant." Redaction needs an actual incidental/bystander
    // signal (e.g. NER role classification), which this pipeline does not yet produce.
    // See docs/identity-resolution-model.md.
    const newPerson = await prisma.person.create({
      data: {
        fullName: name,
        status: 'UNIDENTIFIED',
      },
    });

    resolvedPersons.push(newPerson);

    if (bestMatch && matchedMethod) {
      // TODO(schema/ingestion): We currently don't receive overlapping edge signals (like phone/vehicle ownership
      // or co-occurrence in the same case) from the ingestion pipeline into resolveExtractedPersons.
      // To fully implement SECONDARY_SIGNAL corroboration:
      // 1. The NER ingestion pipeline (process-source.service.ts) must pass the extracted `relations` 
      //    (e.g., OWNS -> Vehicle/Phone) into this function.
      // 2. We would query the database to check if `bestMatch.id` already has edges to those same 
      //    vehicles/phones/bank accounts within `caseId`.
      // 3. If there's an overlap, calculate the bonus:
      //    const bonus = getSecondarySignalBonus(overlappingEdgesCount);
      //    bestScore = Math.min(bestScore + bonus, 1.0);
      //    // Optionally update matchedMethod to 'SECONDARY_SIGNAL' if the bonus pushed it past a threshold.
      
      // Candidate match -> create EntityResolutionCandidate linking to existing person
      // TODO(schema): persist `tier` in EntityResolutionCandidate once a `confidenceTier` column
      // is added to the schema — the value is computed here but the table has no field for it yet.
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const _tier = classifyConfidence(bestScore, TEXT_MATCH_THRESHOLDS);
      await prisma.entityResolutionCandidate.create({
        data: {
          entityType: 'PERSON',
          candidatePersonId: bestMatch.id,
          sourcePersonId: newPerson.id,
          matchMethod: matchedMethod,
          confidenceScore: bestScore,
          status: 'PENDING',
        },
      });
    }
  }
  return resolvedPersons;
}
