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
  
  const candidates = [];

  if (results.matches && results.matches.length > 0) {
    for (const match of results.matches) {
      if (match.score && match.score >= MATCH_THRESHOLD) {
        // Fetch the corresponding Postgres row
        const faceRow = await prisma.faceEmbedding.findUnique({
          where: { id: match.id },
          include: { person: true }
        });

        if (faceRow) {
          candidates.push({
            faceEmbeddingId: faceRow.id,
            person: faceRow.person,
            score: match.score,
          });
        }
      }
    }
  }

  return candidates;
}
