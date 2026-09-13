import { Pinecone } from '@pinecone-database/pinecone';
import { env } from '../src/env.js';

async function main() {
  console.log(`Provisioning Face Index: ${env.PINECONE_FACE_INDEX_NAME}...`);
  const pc = new Pinecone({ apiKey: env.PINECONE_API_KEY });
  
  const existingIndexes = await pc.listIndexes();
  const exists = existingIndexes.indexes?.some((i) => i.name === env.PINECONE_FACE_INDEX_NAME);

  if (exists) {
    console.log(`Index ${env.PINECONE_FACE_INDEX_NAME} already exists.`);
    return;
  }

  await pc.createIndex({
    name: env.PINECONE_FACE_INDEX_NAME,
    dimension: 512, // InsightFace buffalo_l produces 512-d embeddings
    metric: 'cosine',
    spec: {
      serverless: {
        cloud: 'aws',
        region: 'us-east-1',
      },
    },
  });

  console.log(`Successfully created index ${env.PINECONE_FACE_INDEX_NAME}.`);
}

main().catch(console.error);
