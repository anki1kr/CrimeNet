/** The only place a Pinecone SDK client is built. */
import { Pinecone } from '@pinecone-database/pinecone';
import { env } from '../env.js';
import { featureState } from '../config/features.js';
import { AppError } from '../types/app-error.js';
import { safeFetch } from '../utils/fetch.js';

export function getPineconeClient(): Pinecone {
  if (!env.PINECONE_API_KEY) throw AppError.notConfigured('Pinecone', featureState(env, 'pinecone').missing);
  return new Pinecone({ apiKey: env.PINECONE_API_KEY, fetchApi: safeFetch as any });
}
