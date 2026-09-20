import { Pinecone } from '@pinecone-database/pinecone';
import { env } from '../env.js';

let _pc: Pinecone | null = null;

export function getPineconeClient(): Pinecone {
  if (!_pc) {
    _pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
  }
  return _pc;
}

export function getFaceIndex() {
  return getPineconeClient().index(env.PINECONE_FACE_INDEX_NAME);
}

export async function upsertFaceVector(
  id: string,
  embedding: number[],
  metadata: Record<string, any>
) {
  const index = getFaceIndex();
  await index.upsert({ records: [{ id, values: embedding, metadata: metadata as any }] });
}

export async function queryFaceVector(
  embedding: number[],
  topK: number = 5,
  filter?: Record<string, any>
) {
  const index = getFaceIndex();
  return index.query({
    vector: embedding,
    topK,
    filter,
    includeMetadata: true,
  });
}

export async function fetchFaceVector(id: string) {
  const index = getFaceIndex();
  const result = await index.fetch({ ids: [id] });
  return result.records[id]?.values;
}
