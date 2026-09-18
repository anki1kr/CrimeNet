import { queryFaceVector, fetchFaceVector as fetchFaceVectorPinecone } from './pinecone-client.service.js';
import type { Role } from '../auth/rbac.policy.js';

export async function fetchFaceVector(id: string) {
  return fetchFaceVectorPinecone(id);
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
