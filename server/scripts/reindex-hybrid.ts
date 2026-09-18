import prisma from '../src/lib/db.js';
import { pinecone, embeddings } from '../src/lib/pinecone.js';
import { env } from '../src/env.js';

/**
 * Re-indexes all existing case narratives into a new Hybrid Pinecone index.
 * Requires PINECONE_HYBRID_INDEX_NAME to be set.
 */
async function main() {
  if (!env.PINECONE_HYBRID_INDEX_NAME) {
    console.error('\nFatal: PINECONE_HYBRID_INDEX_NAME is not set in env.');
    process.exit(1);
  }

  // Double check the operator actually wants to do this since it uses API credits
  console.log(`Starting hybrid reindex into ${env.PINECONE_HYBRID_INDEX_NAME}...`);
  const hybridIndex = pinecone.Index(env.PINECONE_HYBRID_INDEX_NAME);
  const oldIndex = pinecone.Index(env.PINECONE_INDEX_NAME);

  // Fetch all narrative embeddings from Postgres
  const records = await prisma.caseNarrativeEmbedding.findMany({
    select: {
      id: true,
      caseId: true,
      textSnippet: true,
    }
  });

  console.log(`Found ${records.length} narrative embeddings to reindex.`);

  const batchSize = 100;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    console.log(`Processing batch ${Math.floor(i / batchSize) + 1} of ${Math.ceil(records.length / batchSize)}...`);

    // We can fetch the original dense vectors and metadata from the old index to avoid re-embedding dense
    // But since we need them grouped by namespace, we'll fetch them namespace by namespace
    // Or we can just re-embed dense vectors which is cheap, but fetching is better to perfectly preserve metadata.
    
    // Group batch by namespace
    const byNamespace: Record<string, typeof batch> = {};
    for (const r of batch) {
      const ns = `case:${r.caseId}`;
      if (!byNamespace[ns]) byNamespace[ns] = [];
      byNamespace[ns].push(r);
    }

    for (const [namespace, items] of Object.entries(byNamespace)) {
      const ids = items.map(item => item.id);
      
      // Fetch original vectors and metadata
      const fetchResponse = await oldIndex.namespace(namespace).fetch(ids);
      
      const textsToEmbed: string[] = [];
      const validItems: typeof items = [];

      for (const item of items) {
        const originalRecord = fetchResponse.records[item.id];
        if (originalRecord && originalRecord.values) {
          textsToEmbed.push(item.textSnippet);
          validItems.push(item);
        } else {
          console.warn(`Warning: Record ${item.id} not found in Pinecone, skipping.`);
        }
      }

      if (validItems.length === 0) continue;

      // Generate sparse vectors using Pinecone Inference API
      const sparseResult = await pinecone.inference.embed({
        model: 'pinecone-sparse-english-v0',
        inputs: textsToEmbed,
        parameters: { inputType: 'passage', truncate: 'END' }
      });

      const upsertBatch = validItems.map((item, idx) => {
        const originalRecord = fetchResponse.records[item.id];
        const sparseData = sparseResult.data[idx];

        if (sparseData.vectorType !== 'sparse' || !sparseData.sparseValues || !sparseData.sparseIndices) {
          throw new Error('Unexpected sparse vector shape for document');
        }

        return {
          id: item.id,
          values: originalRecord.values,
          sparseValues: {
            indices: sparseData.sparseIndices,
            values: sparseData.sparseValues
          },
          metadata: originalRecord.metadata
        };
      });

      // Upsert to the new hybrid index
      await hybridIndex.namespace(namespace).upsert(upsertBatch);
    }
  }

  console.log('Hybrid reindex complete.');
}

main()
  .catch((err) => { console.error('\nFatal:', err); process.exit(1); })
  .finally(() => prisma.$disconnect());
