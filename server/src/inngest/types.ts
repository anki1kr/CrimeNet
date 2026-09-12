import { eventType } from 'inngest';
import { z } from 'zod';

/**
 * Fired by the evidence upload controller immediately after:
 *  1. The file has been uploaded to R2.
 *  2. An `EvidenceFile` row has been created in Postgres.
 *
 * The heavy pipeline (chunking → embedding → Pinecone indexing) runs
 * inside the `process-source` Inngest function triggered by this event.
 */
export const sourceCreated = eventType('source/created', {
    schema: z.object({
        /** PG `EvidenceFile.id` — also the Inngest correlation key. */
        evidenceFileId: z.string(),
        /** PG `Case.id` — determines the Pinecone namespace `case:{caseId}`. */
        caseId: z.string(),
        /** R2 object key, e.g. `cases/{caseId}/evidence/{id}.pdf`. */
        r2ObjectKey: z.string(),
        /** Detected MIME type, e.g. `"application/pdf"`. */
        mimeType: z.string(),
        /** Original filename as uploaded by the client. */
        fileName: z.string(),
        /**
         * Police station ID denormalized from Case at upload time.
         * Used to correctly populate `FaceEmbedding.policeStationId`
         * without a join inside the async pipeline.
         */
        policeStationId: z.string(),
    }),
});