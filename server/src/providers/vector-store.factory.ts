import type { VectorStore } from './vector.store.js';
import { PineconeStore } from './pinecone.store.js';

let storeInstance: VectorStore | null = null;

export function getVectorStore(): VectorStore {
  if (storeInstance) return storeInstance;

  storeInstance = new PineconeStore();

  return storeInstance;
}
