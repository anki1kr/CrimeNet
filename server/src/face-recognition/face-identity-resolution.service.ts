import { Prisma } from '../generated/prisma/client.js';
import prisma from '../lib/db.js';
import type { ExtractedEntity } from '../nlp/ner-client.service.js';

/**
 * Triggered when a face has no Pinecone matches above the match threshold
 * (i.e. this is a genuinely new face in the database, not a known person).
 *
 * Attempts a best-effort name inference by tallying PERSON entities extracted
 * from *all* narrative chunks in the same case (not just this one evidence
 * file). If a clear majority name exists, it is attached to the new Person row
 * as a tentative `fullName` with `identitySource: 'FIR_INFERRED'` so the
 * investigator has something concrete to review.
 *
 * IMPORTANT: this function NEVER writes `status: 'CONFIRMED'` or
 * `identitySource: 'CONFIRMED'`. The FaceEmbedding is always left as
 * `status: 'PENDING'` — exactly like a Pinecone vector-matched candidate.
 * The only code paths that may promote a face to CONFIRMED are
 * `confirmFaceMatch` and `rejectFaceMatch` in face-recognition.controller.ts,
 * which require an authenticated investigator action.
 */
export async function resolveNewFaceIdentity(
  faceEmbeddingId: string,
  evidenceFileId: string,
): Promise<void> {
  // ── Step 1: look up the case this evidence file belongs to ──────────────
  const evidenceFile = await prisma.evidenceFile.findUnique({
    where: { id: evidenceFileId },
    select: { caseId: true },
  });

  // ── Step 2: query NER entities across the whole case ────────────────────
  let inferredName: string | null = null;

  if (evidenceFile) {
    const chunks = await prisma.caseNarrativeEmbedding.findMany({
      where: {
        caseId: evidenceFile.caseId,
        extractedEntities: { not: Prisma.JsonNull },
      },
      select: { extractedEntities: true },
    });

    // ── Step 3: parse and tally PERSON entities ────────────────────────────
    // Deliberately conservative: a single NER mention is a weak, unverified signal. We only
    // ever suggest — never confirm — an identity from this signal. See
    // docs/identity-resolution-model.md for the confidence model this follows.
    const tally = new Map<string, { originalText: string; count: number }>();

    for (const chunk of chunks) {
      // extractedEntities comes back from Prisma as `unknown` (Json column).
      // Validate the shape defensively before trusting it.
      if (!Array.isArray(chunk.extractedEntities)) continue;

      const entities = chunk.extractedEntities as unknown as ExtractedEntity[];

      for (const entity of entities) {
        if (
          typeof entity !== 'object' ||
          entity === null ||
          typeof entity.text !== 'string' ||
          typeof entity.label !== 'string'
        ) {
          continue;
        }

        if (entity.label.toLowerCase() !== 'person') continue;

        const key = entity.text.trim().toLowerCase();
        if (!key) continue;

        const existing = tally.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          tally.set(key, { originalText: entity.text.trim(), count: 1 });
        }
      }
    }

    // Determine the mode (most frequent) PERSON name.
    // On a tie or empty tally, fall back to null — don't guess.
    let maxCount = 0;
    let modeEntry: { originalText: string; count: number } | null = null;
    let isTie = false;

    for (const entry of tally.values()) {
      if (entry.count > maxCount) {
        maxCount = entry.count;
        modeEntry = entry;
        isTie = false;
      } else if (entry.count === maxCount) {
        isTie = true;
      }
    }

    if (modeEntry && !isTie) {
      inferredName = modeEntry.originalText;
    }
  }

  // ── Step 4: create Person and update FaceEmbedding ──────────────────────
  const personData: Prisma.PersonCreateInput = inferredName
    ? { status: 'UNIDENTIFIED', fullName: inferredName }
    : { status: 'UNIDENTIFIED' };

  const person = await prisma.person.create({ data: personData });

  await prisma.faceEmbedding.update({
    where: { id: faceEmbeddingId },
    data: {
      personId: person.id,
      // ALWAYS pending — only an investigator action via confirmFaceMatch /
      // rejectFaceMatch may ever set this to CONFIRMED or REJECTED.
      status: 'PENDING',
      identitySource: inferredName ? 'FIR_INFERRED' : undefined,
    },
  });
}
