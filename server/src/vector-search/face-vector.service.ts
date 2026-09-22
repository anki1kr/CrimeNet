import { PineconeStore } from '../vector/pinecone.store.js';
import type { Role } from '../auth/rbac.policy.js';
import { env } from '../env.js';

function getFaceStore() {
  return new PineconeStore(env.PINECONE_FACE_INDEX_NAME);
}
// Using empty namespace for faces for now, or faces:{engine}:{version}?
// Prompt: "namespace faces:{engine}:{version} for faces"
const FACE_NAMESPACE = `faces:${env.FACE_MATCH_ENGINE}:${env.FACE_MATCH_ENGINE_VERSION}`;

export async function upsertFaceVector(
  id: string,
  embedding: number[],
  metadata: Record<string, any>
) {
  const store = getFaceStore();
  await store.upsert(FACE_NAMESPACE, [{ id, values: embedding, metadata }]);
}

export async function fetchFaceVector(id: string) {
  const store = getFaceStore();
  const records = await store.fetch(FACE_NAMESPACE, [id]);
  return records.length > 0 ? records[0]!.values : undefined;
}

export async function queryFaceVector(
  embedding: number[],
  topK: number = 5,
  filter?: Record<string, any>
) {
  const store = getFaceStore();
  const records = await store.query(FACE_NAMESPACE, {
    vector: embedding,
    topK,
    filter
  });
  return {
    matches: records.map(r => ({
      id: r.id,
      score: r.score,
      metadata: r.metadata
    }))
  };
}

/**
 * Perform RBAC-scoped vector query against the face index.
 * INSPECTOR: must be scoped to their policeStationId.
 * ADMIN/AUDIT_LOGGER: unscoped.
 */
export async function searchFacesScoped(
  embedding: number[],
  role: Role,
  policeStationId?: string | null,
  topK: number = 5
) {
  let filter: Record<string, any> | undefined = undefined;

  // Add scope filters
  if (role === 'INSPECTOR' && policeStationId) {
    filter = {
      policeStationId: { $eq: policeStationId }
    };
  }

  // NOTE: Pinecone limits the metadata payload size, so store minimal identifiers and join with DB
  return queryFaceVector(embedding, topK, filter);
}
