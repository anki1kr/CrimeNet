import { searchFacesScoped } from '../vector-search/face-vector.service.js';
import prisma from '../lib/db.js';
import type { Role } from '../auth/rbac.policy.js';

const MATCH_THRESHOLD = 0.65; // ~0.62-0.70 tunable

export async function matchFace(
  embedding: number[],
  role: Role,
  policeStationId?: string | null
) {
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

  const candidates = [];
  for (const match of highConfidenceMatches) {
    const faceRow = faceRowMap.get(match.id);
    if (faceRow) {
      candidates.push({
        faceEmbeddingId: faceRow.id,
        person: faceRow.person,
        score: match.score!, // Guaranteed above by filter
      });
    }
  }

  return candidates;
}
