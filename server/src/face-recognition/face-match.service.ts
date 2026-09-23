import { searchFacesScoped } from '../vector-search/face-vector.service.js';
import prisma from '../lib/db.js';
import type { Role } from '../auth/rbac.policy.js';
import { getFaceTier, type ConfidenceTier } from './calibration.service.js';

export interface FaceCandidate {
  person: any; // Awaited<ReturnType<typeof prisma.person.findUnique>>
  score: number;
  confidenceTier: ConfidenceTier;
  topEmbeddings: string[];
}

export async function matchFace(
  embedding: number[],
  role: Role,
  policeStationId?: string | null,
  probeFaceId?: string
): Promise<FaceCandidate[]> {
  // Query Pinecone
  const results = await searchFacesScoped(embedding, role, policeStationId, 20); // fetch more to allow for filtering
  
  if (!results.matches || results.matches.length === 0) {
    return [];
  }

  const rawMatches = results.matches;
  const matchedIds = rawMatches.map((m: any) => m.id);
  
  const faceRows = await prisma.faceEmbedding.findMany({
    where: { id: { in: matchedIds } },
    include: { 
      person: true,
      rejectedPairs: true
    }
  });

  const faceRowMap = new Map(faceRows.map(row => [row.id, row]));

  // Group by personId
  const personMap = new Map<string, {
    person: any,
    scores: { faceId: string, score: number }[]
  }>();

  for (const match of rawMatches) {
    if (probeFaceId && match.id === probeFaceId) continue; // Exclude self
    
    const faceRow = faceRowMap.get(match.id);
    if (!faceRow || !faceRow.personId) continue; // Skip if no person

    // Exclude if this face was explicitly rejected for this person
    const isRejected = faceRow.rejectedPairs.some(rp => rp.personId === faceRow.personId);
    if (isRejected) continue;

    const personId = faceRow.personId;
    if (!personMap.has(personId)) {
      personMap.set(personId, {
        person: faceRow.person,
        scores: []
      });
    }

    personMap.get(personId)!.scores.push({
      faceId: faceRow.id,
      score: match.score!
    });
  }

  const candidates: FaceCandidate[] = [];
  
  for (const [_, data] of personMap.entries()) {
    // Sort scores descending
    data.scores.sort((a, b) => b.score - a.score);
    
    // Take top 5 maximum per person (gallery)
    const top5 = data.scores.slice(0, 5);
    
    // Mean of top 2
    const top2 = top5.slice(0, 2);
    const aggScore = top2.reduce((acc, curr) => acc + curr.score, 0) / top2.length;
    
    const tier = getFaceTier(aggScore);
    
    // If we have calibration, and it's below LOW, skip (unless uncalibrated mode allows it)
    if (tier !== 'UNCALIBRATED' && aggScore < 0.3) {
      continue; // Basic baseline filter
    }

    candidates.push({
      person: data.person,
      score: aggScore,
      confidenceTier: tier,
      topEmbeddings: top5.map(s => s.faceId)
    });
  }

  // Sort overall by score descending
  candidates.sort((a, b) => b.score - a.score);

  return candidates;
}
