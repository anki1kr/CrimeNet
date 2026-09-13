import { inngest } from './client.js';
import { z } from 'zod';
import { eventType } from 'inngest';
import prisma from '../lib/db.js';
import { upsertFaceVector } from '../vector-search/pinecone-client.service.js';

export const faceUpsertEvent = eventType('face/upsert', {
  schema: z.object({
    faces: z.array(z.object({
      id: z.string(), // PG id
      embedding: z.array(z.number()),
      policeStationId: z.string(),
      status: z.string(),
    })),
  }),
});

export const pineconeUpsert = inngest.createFunction(
  {
    id: 'pinecone-face-upsert',
    retries: 3,
    triggers: [{ event: faceUpsertEvent }],
  },
  async ({ event, step }) => {
    const { faces } = event.data;
    if (faces.length === 0) return { upserted: 0 };

    // 1. Upsert to Pinecone Face Index
    await step.run('upsert-faces-to-pinecone', async () => {
      for (const face of faces) {
        await upsertFaceVector(
          face.id,
          face.embedding,
          {
            policeStationId: face.policeStationId,
            status: face.status,
          }
        );
      }
    });

    // 2. Mark as synced in Postgres
    await step.run('mark-faces-synced', async () => {
      await prisma.faceEmbedding.updateMany({
        where: { id: { in: faces.map(f => f.id) } },
        data: { pineconeSyncedAt: new Date() },
      });
    });

    return { upserted: faces.length };
  }
);
