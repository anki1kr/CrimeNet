import prisma from '../lib/db.js';
import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';
import { isPhoneticMatch } from '../entity-resolution/phonetic-match.service.js';
import { redactNonRelevantPii } from '../security/pii-redaction.service.js';
import { classifyConfidence, type ConfidenceThresholds } from '../entity-resolution/resolution-confidence.js';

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

export async function resolveExtractedPersons(personNames: string[]) {
  // Deduplicate incoming names
  const uniqueNames = Array.from(new Set(personNames.map((n) => n.trim()))).filter(Boolean);
  if (uniqueNames.length === 0) return;

  // Fetch all existing persons to compare against.
  // In a massive DB this would be chunked/filtered, but for now we pull candidates.
  // We'll only pull those with a fullName to compare.
  const existingPersons = await prisma.person.findMany({
    where: { fullName: { not: null } },
    select: { id: true, fullName: true, aliases: true },
  });

  for (const name of uniqueNames) {
    let bestMatch = null;
    let bestScore = 0;
    let matchedMethod: 'FUZZY' | 'PHONETIC' | null = null;

    for (const p of existingPersons) {
      if (!p.fullName) continue;

      // 1. Fuzzy Match
      const score = getFuzzyScore(name, p.fullName);
      if (score > TEXT_MATCH_THRESHOLDS.medium && score > bestScore) {
        bestScore = score;
        bestMatch = p;
        matchedMethod = 'FUZZY';
      }

      // 2. Phonetic Match — only considered when no fuzzy match has already reached MEDIUM.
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

    if (bestMatch && matchedMethod) {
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
}
