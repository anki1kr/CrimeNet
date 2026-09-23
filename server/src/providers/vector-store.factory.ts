import { env } from '../env.js';
import type { VectorStore } from './vector.store.js';
import { PineconeStore } from './pinecone.store.js';
import { PgVectorStore } from './pgvector.store.js';

let storeInstance: VectorStore | null = null;

export function getVectorStore(): VectorStore {
  if (storeInstance) return storeInstance;

  switch (env.VECTOR_STORE) {
    case 'pinecone':
      storeInstance = new PineconeStore();
      break;
    case 'pgvector':
      storeInstance = new PgVectorStore();
      break;
    default:
      storeInstance = new PineconeStore();
  }

  return storeInstance;
}
