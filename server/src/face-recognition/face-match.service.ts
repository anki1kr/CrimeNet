import { searchFacesScoped } from '../vector-search/face-vector.service.js';
import prisma from '../lib/db.js';
import type { Role } from '../auth/rbac.policy.js';
import { classifyConfidence, type ConfidenceTier } from '../entity-resolution/resolution-confidence.js';

/**
 * Threshold boundaries for face-embedding cosine similarity scores.
 * See entity-resolution/resolution-confidence.ts for why these differ from
 * the text-match thresholds in entity-resolution.service.ts.
 */
const FACE_MATCH_THRESHOLDS = { high: 0.85, medium: 0.65 } as const;

/** Minimum score to surface any face candidate at all — equal to FACE_MATCH_THRESHOLDS.medium. */
const MATCH_THRESHOLD = FACE_MATCH_THRESHOLDS.medium;

export interface FaceCandidate {
  faceEmbeddingId: string;
  person: Awaited<ReturnType<typeof prisma.faceEmbedding.findMany<{ include: { person: true } }>>>[number]['person'];
  score: number;
  confidenceTier: ConfidenceTier;
}

export async function matchFace(
  embedding: number[],
  role: Role,
  policeStationId?: string | null
): Promise<FaceCandidate[]> {
  // Query Pinecone
  const results = await searchFacesScoped(embedding, role, policeStationId, 5);
  
  if (!results.matches || results.matches.length === 0) {
    return [];
  }

  const highConfidenceMatches = results.matches.filter(m => m.score && m.score >= MATCH_THRESHOLD);
  if (highConfidenceMatches.length === 0) {
    return [];
  }

  const matchedIds = highConfidenceMatches.map(m => m.id);
  const faceRows = await prisma.faceEmbedding.findMany({
    where: { id: { in: matchedIds } },
    include: { person: true }
  });

  const faceRowMap = new Map(faceRows.map(row => [row.id, row]));

  const candidates: FaceCandidate[] = [];
  for (const match of highConfidenceMatches) {
    const faceRow = faceRowMap.get(match.id);
    if (faceRow) {
      const score = match.score!; // Guaranteed above by filter
      candidates.push({
        faceEmbeddingId: faceRow.id,
        person: faceRow.person,
        score,
        confidenceTier: classifyConfidence(score, FACE_MATCH_THRESHOLDS),
      });
    }
  }

  return candidates;
}
