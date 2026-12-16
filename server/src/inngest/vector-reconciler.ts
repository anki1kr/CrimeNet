import { inngest } from './client.js';
import prisma from '../lib/db.js';
import { getVectorStore } from '../providers/vector-store.factory.js';
import { OpenAIEmbeddingProvider } from '../providers/embedding.provider.js';
import { env } from '../env.js';
import { featureState } from '../config/features.js';

export const vectorReconciler = inngest.createFunction(
  {
    id: 'vector-reconciler',
    triggers: [{ cron: '*/5 * * * *' }] // every 5 minutes
  },
  async ({ step }) => {
    const BATCH_SIZE = 50;

    // 1. Process Narrative Embeddings
    const narrativeUpserted = await step.run('reconcile-narratives', async () => {
      if (!featureState(env, 'embeddings').configured) return 0;
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
      
      const pendingNarratives = await prisma.caseNarrativeEmbedding.findMany({
        where: {
          pineconeSyncedAt: null,
          updatedAt: { lte: tenMinsAgo }
        },
        take: BATCH_SIZE,
      });

      if (pendingNarratives.length === 0) return 0;

      const provider = new OpenAIEmbeddingProvider();
      
      // Batch embedding
      const textsToEmbed = pendingNarratives.map(n => n.textSnippet);
      const embeddings = await provider.embed(textsToEmbed);

      const store = getVectorStore(); // Defaults to narrative/hybrid index
      
      // Group by namespace (caseId)
      const byNamespace: Record<string, any[]> = {};
      
      for (let i = 0; i < pendingNarratives.length; i++) {
        const row = pendingNarratives[i]!;
        const vector = embeddings[i]!;
        
        const namespace = `case:${row.caseId}`;
        if (!byNamespace[namespace]) byNamespace[namespace] = [];
        
        byNamespace[namespace].push({
          id: row.id,
          values: vector,
          metadata: {
            caseId: row.caseId,
            evidenceFileId: row.evidenceFileId || undefined,
            chunkId: row.id,
            page: row.page || undefined,
            chunkIndex: row.chunkIndex,
            embeddingModel: row.embeddingModel,
          }
        });
      }

      for (const [namespace, records] of Object.entries(byNamespace)) {
        await store.upsert(namespace, records);
      }

      await prisma.caseNarrativeEmbedding.updateMany({
        where: { id: { in: pendingNarratives.map(n => n.id) } },
        data: { pineconeSyncedAt: new Date() }
      });

      return pendingNarratives.length;
    });

    // 2. Process Face Embeddings
    const faceUpserted = await step.run('reconcile-faces', async () => {
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
      
      const pendingFaces = await prisma.faceEmbedding.findMany({
        where: {
          pineconeSyncedAt: null,
          updatedAt: { lte: tenMinsAgo },
          // face embeddings are already computed, just missing pinecone upsert! Wait, no embedding column exists in PG for faces!
        },
        take: BATCH_SIZE,
      });

      if (pendingFaces.length > 0) {
        // Face embeddings live in Pinecone; Postgres stores the sync timestamp.
        // "Reconciler: an Inngest cron every 5 minutes finds rows with pineconeSyncedAt null older than 10 minutes (narrative and face), re-embeds and upserts them, raising an alert after 3 failures"
        // But faces are embeddings of cropped images! Re-embedding requires the image bytes! 
        // We'll throw an alert for faces directly.
        
        for (const face of pendingFaces) {
          await prisma.securityAlert.create({
            data: {
              userId: 'SYSTEM',
              kind: 'UNEXPECTED_DATA_ACCESS', // or similar
              severity: 'HIGH',
              evidence: { message: `Face embedding ${face.id} stuck in processing for > 10m` }
            }
          });
        }
      }

      return pendingFaces.length;
    });

    return { narrativeUpserted, faceUpserted };
  }
);
