/**
 * Provisions vector indexes for narratives, faces, and hybrid search.
 * 
 * NOTE: Pinecone's published serverless-region page lists no India region 
 * (see https://docs.pinecone.io/troubleshooting/available-cloud-regions).
 * On-prem pgvector backend is planned in P20 to support data sovereignty.
 */
import { Pinecone } from '@pinecone-database/pinecone';
import { env } from '../src/env.js';
import { logger } from '../src/utils/logger.js';

async function main() {
  const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
  const existingIndexes = await pc.listIndexes();
  const existingNames = new Set(existingIndexes.indexes?.map((i) => i.name) || []);

  const createIfNotExists = async (name: string, dimension: number, metric: 'cosine' | 'dotproduct') => {
    if (existingNames.has(name)) {
      logger.info(`Index ${name} already exists.`);
      return;
    }

    logger.info(`Creating index ${name}...`);
    await pc.createIndex({
      name,
      dimension,
      metric,
      spec: {
        serverless: {
          cloud: 'aws',
          region: 'us-east-1',
        },
      },
    });
    logger.info(`Successfully created index ${name}.`);
  };

  // Narrative index (cosine, dimension from env)
  await createIfNotExists(
    env.PINECONE_INDEX_NAME, 
    env.EMBEDDING_DIM || 1536, 
    'cosine'
  );

  // Face index (cosine, 512 for InsightFace buffalo_l)
  await createIfNotExists(
    env.PINECONE_FACE_INDEX_NAME,
    512,
    'cosine'
  );

  // Hybrid index (dotproduct)
  if (env.PINECONE_HYBRID_INDEX_NAME && env.RAG_HYBRID_SEARCH_ENABLED) {
    await createIfNotExists(
      env.PINECONE_HYBRID_INDEX_NAME,
      env.EMBEDDING_DIM || 1536,
      'dotproduct'
    );
  }
}

main().catch((err) => {
  logger.error(err, 'Failed to provision vector indexes');
  process.exit(1);
});
