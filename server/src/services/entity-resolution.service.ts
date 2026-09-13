import prisma from '../lib/db.js';
import { getFuzzyScore } from '../entity-resolution/fuzzy-match.service.js';
import { isPhoneticMatch } from '../entity-resolution/phonetic-match.service.js';
import { redactNonRelevantPii } from '../security/pii-redaction.service.js';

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
      if (score > 0.8 && score > bestScore) {
        bestScore = score;
        bestMatch = p;
        matchedMethod = 'FUZZY';
      }

      // 2. Phonetic Match
      if (isPhoneticMatch(name, p.fullName) && bestScore < 0.8) {
        bestScore = 0.75; // Arbitrary high score for phonetic match if no better fuzzy match
        bestMatch = p;
        matchedMethod = 'PHONETIC';
      }
      
      // Also check aliases if needed, skipping for brevity unless requested.
      for (const alias of p.aliases) {
        const aliasScore = getFuzzyScore(name, alias);
        if (aliasScore > 0.8 && aliasScore > bestScore) {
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
